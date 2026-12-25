import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

const month = (page: Page) => page.getByRole("combobox", { name: "月" });
const day = (page: Page) => page.getByRole("combobox", { name: "日" });

/** The coming birthdays are worked out in the browser only, so once they show, the page answers clicks. */
async function openBirthdays(page: Page, hash = "") {
  await page.clock.setFixedTime(new Date("2026-09-01T04:00:00Z"));
  await page.goto(`/zh/birthdays${hash}`);
  await expect(page.getByRole("region", { name: "接下来谁过生日" }).getByRole("listitem").first()).toBeVisible();
}

test("a visitor finds the pandas born on their birthday, and the address keeps the day", async ({ page }) => {
  await openBirthdays(page);
  await expect(page.getByText("先选你的生日。下一个过生日的在9月3日：")).toBeVisible();

  await month(page).selectOption("9");
  await day(page).selectOption("3");
  await expect(page.getByText("有 1 只熊猫和你同一天生日")).toBeVisible();
  const xiLun = page.getByRole("region", { name: "你的生日是" }).getByRole("link", { name: /喜伦/ });
  await expect(xiLun).toHaveAttribute("href", "/zh/pandas/xi-lun");
  await expect(xiLun).toContainText("2016 年");
  await expect(xiLun.locator("img")).toHaveAttribute("src", /\/media\/pandas\/photos\/xi-lun\.png$/);
  await expect(page).toHaveURL(/\/zh\/birthdays#09-03$/);

  await page.reload();
  await expect(month(page)).toHaveValue("9");
  await expect(day(page)).toHaveValue("3");
  await expect(page.getByText("有 1 只熊猫和你同一天生日")).toBeVisible();
});

test("a day without a panda names the closest one, and the skip button moves to it", async ({ page }) => {
  await openBirthdays(page, "#09-02");
  await expect(page.getByText(/^资料里还没有这天出生的熊猫。最近的在9月[13]日，只差 1 天：$/)).toBeVisible();
  await page.getByRole("button", { name: "下一个有熊猫的日子" }).click();
  await expect(page).toHaveURL(/#09-03$/);
  await expect(page.getByText("有 1 只熊猫和你同一天生日")).toBeVisible();
});

test("a deceased panda is marked, and has no coming birthday", async ({ page }) => {
  await openBirthdays(page, "#09-01");
  await expect(page.getByRole("link", { name: /团团/ })).toContainText("2004 年，已离世");
  const upcoming = page.getByRole("region", { name: "接下来谁过生日" });
  await expect(upcoming).toContainText("9月3日还有 2 天喜伦10 岁");
  await expect(upcoming).not.toContainText("团团");
});

test("a month that is shorter keeps the day inside it", async ({ page }) => {
  await openBirthdays(page, "#01-31");
  await month(page).selectOption("2");
  await expect(day(page)).toHaveValue("29");
  await expect(page.getByText("没有一只生在 2 月。")).toBeVisible();
});

test("the picture to share is a PNG of the chosen day and goes away with it", async ({ page }) => {
  await openBirthdays(page, "#09-03");
  await page.getByRole("button", { name: "做成分享图" }).click();
  await expect(page.getByRole("img", { name: "分享图: 我和喜伦同一天生日" })).toBeVisible();
  await expect(page.getByRole("link", { name: "保存图片" })).toBeFocused();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "保存图片" }).click()]);
  expect(download.suggestedFilename()).toBe("zhipanda-09-03.png");
  const png = await readFile(await download.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1440]);

  await day(page).selectOption("4");
  await expect(page.getByRole("img", { name: /^分享图/ })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "一圈是一年，每一道是一只熊猫的生日" })).toBeVisible();
});

test("going back to the year returns the focus to the picture button", async ({ page }) => {
  await openBirthdays(page, "#09-03");
  const make = page.getByRole("button", { name: "做成分享图" });
  await make.press("Enter");
  await page.getByRole("button", { name: "看回全年" }).press("Enter");
  await expect(make).toBeFocused();
});

test("someone born today can say so", async ({ page }) => {
  await openBirthdays(page);
  await page.getByRole("button", { name: "我就是今天生日" }).click();
  await expect(page).toHaveURL(/#09-01$/);
  await expect(page.getByText("有 1 只熊猫和你同一天生日")).toBeVisible();
  await expect(page.getByRole("button", { name: "做成分享图" })).toBeVisible();
});

test("a photo that waits for permission only shows on the day the visitor chose", async ({ page }) => {
  await page.route((url) => url.pathname === "/api/birthdays" && url.searchParams.get("day") === "09-03", (route) =>
    route.fulfill({ json: { "xi-lun": { src: "/brand/zhipanda-mark.svg?photo", focus: null, onChoiceOnly: true } } }));
  const photo = page.getByRole("region", { name: "你的生日是" }).locator('img[src$="?photo"]');
  const answered = page.waitForResponse(/\/api\/birthdays\?day=09-03$/);
  await openBirthdays(page);
  await answered;
  await expect(page.getByText("下一个过生日的在9月3日")).toBeVisible();
  await expect(photo).toHaveCount(0);
  await month(page).selectOption("9");
  await day(page).selectOption("3");
  await expect(photo).toHaveCount(1);
  await day(page).selectOption("4");
  await expect(page.getByText("最近的在9月3日，只差 1 天")).toBeVisible();
  await expect(photo).toHaveCount(0);
});

test("the home page hands the chosen day over", async ({ page }) => {
  await page.goto("/zh");
  await expect(page.getByText("下一个过生日的是")).toBeVisible();
  await month(page).selectOption("9");
  await day(page).selectOption("3");
  await page.getByRole("link", { name: "看全年的熊猫生日" }).click();
  await expect(page).toHaveURL(/\/zh\/birthdays#09-03$/);
  await expect(page.getByText("有 1 只熊猫和你同一天生日")).toBeVisible();
});

test("the photos of a day are public, and an unknown day is not found", async ({ request }) => {
  const known = await request.get("/api/birthdays?day=09-03");
  expect(known.status()).toBe(200);
  expect(Object.keys(await known.json())).toEqual(["xi-lun"]);
  expect(await (await request.get("/api/birthdays?day=01-01")).json()).toEqual({});
  expect((await request.get("/api/birthdays?day=02-30")).status()).toBe(404);
});
