import { expect, test } from "@playwright/test";

test("opens on where pandas live, in black where it is night and white where it is day", async ({ page }) => {
  // 17:00 UTC in August: noon in Atlanta and Washington.
  await page.clock.setFixedTime(new Date("2026-08-12T17:00:00Z"));
  await page.goto("/en/pandas");
  await expect(page.getByRole("heading", { level: 1, name: "5 pandas" })).toBeVisible();
  const east = page.getByRole("region", { name: "Washington time 13:00" });
  await expect(east).toBeVisible();
  const home = page.getByRole("region", { name: "Zoo Atlanta" });
  await expect(home).not.toHaveAttribute("data-dark");
  await expect(home.getByText("Light there now")).toBeVisible();
  await expect(east.getByText("Probably asleep")).toBeVisible();
  const atlanta = page.getByRole("list", { name: "Zoo Atlanta" });
  await expect(atlanta.getByRole("link", { name: "Xi Lun" })).toHaveAttribute("href", "/en/pandas/xi-lun");
  await expect(page.getByRole("link", { name: "Zoo Atlanta" })).toHaveAttribute("href", "/en/places/zoo-atlanta");

  await page.clock.setFixedTime(new Date("2026-08-13T04:00:00Z"));
  await page.reload();
  await expect(page.getByRole("region", { name: "Washington time 00:00" })).toBeVisible();
  await expect(home).toHaveAttribute("data-dark");
  await expect(home.getByText("Dark there now")).toBeVisible();
});

test("a panda has a pink ring on its birthday, by the date where it lives", async ({ page }) => {
  // Already 4 September by UTC, still the 3rd in Atlanta: the birthday of Xi Lun.
  await page.clock.setFixedTime(new Date("2026-09-04T02:00:00Z"));
  await page.goto("/zh/pandas");
  await expect(page.getByRole("link", { name: /喜伦\s*今天生日/ })).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-09-04T12:00:00Z"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "华盛顿时间 08:00" })).toBeVisible();
  await expect(page.getByText("今天生日")).toHaveCount(0);
});

test("the years go from the latest to the first", async ({ page }) => {
  await page.goto("/zh/pandas?by=year");
  await expect(page.getByRole("navigation", { name: "怎么看" }).getByRole("link", { name: "哪年生" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText(["2016", "2005", "2004", "1998"]);
  await expect(page.getByRole("list", { name: "2004" }).getByRole("link", { name: /团团\s*已离世/ })).toBeVisible();
  await page.getByRole("navigation", { name: "跳到哪一年" }).getByRole("link", { name: "1998" }).click();
  await expect(page.getByRole("heading", { name: "1998" })).toBeInViewport();
});

test("one choice is added to another and taken away again, without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/en/pandas?by=name");
  const pandas = page.getByRole("main").getByRole("listitem");
  await expect(pandas).toHaveCount(5);

  await page.getByRole("link", { name: "Male", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/pandas\?sex=male$/);
  await expect(pandas).toHaveCount(3);
  await expect(page.getByText(/so they are missing here/)).toBeVisible();
  await page.getByRole("link", { name: "Deceased", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/pandas\?status=deceased&sex=male$/);
  await expect(page.getByText("1 panda found")).toBeVisible();
  await expect(page.getByRole("link", { name: "Tuan Tuan Born 2004, Deceased" })).toBeVisible();

  await page.getByRole("link", { name: "Male", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/pandas\?status=deceased$/);
  await page.getByRole("link", { name: "Deceased", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/pandas\?by=name$/);
  await context.close();
});

test("a search looks at names, offers places and says when there is nothing", async ({ page }) => {
  await page.goto("/zh/pandas");
  const search = page.getByRole("searchbox", { name: "找熊猫" });
  await search.fill("mei xiang");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/zh\/pandas\?q=mei\+xiang$/);
  await expect(page.getByText("找到 1 只")).toBeVisible();
  await expect(page.getByRole("link", { name: /美香/ })).toHaveAttribute("href", "/zh/pandas/mei-xiang");

  await page.goto("/zh/pandas?q=atlanta");
  await expect(page.getByRole("link", { name: "亚特兰大动物园" })).toHaveAttribute("href", "/zh/places/zoo-atlanta");

  await page.goto("/zh/pandas?q=zzzz");
  await expect(page.getByText("没有找到这样的熊猫。")).toBeVisible();
  await page.getByRole("link", { name: "看全部熊猫" }).click();
  await expect(page).toHaveURL(/\/zh\/pandas\?by=name$/);
});

test("an address nobody can mean still opens the index, and the language switch keeps the choice", async ({ page }) => {
  await page.goto("/en/pandas?status=invalid&page=0&place=%3Cb%3E&unsupported=value");
  await expect(page.getByRole("navigation", { name: "Ways to look" }).getByRole("link", { name: "Where they live" })).toHaveAttribute("aria-current", "page");
  await page.goto("/zh/pandas?q=mei&sex=female");
  await expect(page.getByRole("banner").getByRole("link", { name: "English", exact: true })).toHaveAttribute("href", "/en/pandas?q=mei&sex=female");
});

for (const width of [320, 390]) {
  test(`every view fits a screen ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/zh/pandas", "/en/pandas", "/en/pandas?by=year", "/en/pandas?by=name", "/zh/pandas?place=zoo-atlanta", "/zh/pandas?born=2005"]) {
      await page.goto(path);
      await expect(page.getByTestId("panda-index")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(width);
    }
  });
}
