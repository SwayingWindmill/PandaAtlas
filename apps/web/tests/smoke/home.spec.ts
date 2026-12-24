import { expect, test, type Page } from "@playwright/test";

const MY_PANDA_KEY = "zhipanda:my-panda:v1";
const hero = (page: Page) => page.locator("section", { has: page.getByRole("heading", { level: 1 }) });

/** Day counts are worked out in the browser only, so once they show, the page answers clicks. */
async function openHome(page: Page) {
  await page.goto("/zh");
  await expect(hero(page)).toContainText("下个生日");
}

test("a new visitor picks a panda, and the home page and header remember it", async ({ page }) => {
  await openHome(page);

  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeVisible();
  const faces = page.getByRole("group", { name: "选一只熊猫" });
  await faces.getByRole("button", { name: "喜伦" }).click();
  await expect(faces.getByRole("button", { name: "喜伦" })).toHaveAttribute("aria-pressed", "true");
  await expect(hero(page).getByRole("img", { name: "喜伦" })).toHaveAttribute("src", /\/media\/pandas\/photos\/xi-lun\.png$/);
  await expect(hero(page)).toContainText("住在亚特兰大动物园。");

  await page.getByRole("button", { name: "就是它" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "今天的喜伦" })).toBeVisible();
  const header = page.getByRole("banner").getByRole("link", { name: "我的熊猫：喜伦" });
  await expect(header).toHaveAttribute("href", "/zh/me");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "今天的喜伦" })).toBeVisible();
  await expect(page.getByRole("link", { name: "看看喜伦" })).toHaveAttribute("href", "/zh/pandas/xi-lun");

  await page.getByRole("button", { name: "换一只" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeVisible();

  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1, name: "Xi Lun today" })).toBeVisible();
});

test("counts days, birthdays and the clock where the panda lives", async ({ page }) => {
  // 2 September 2026, 21:30 in Atlanta: the eve of Xi Lun's tenth birthday, already the 3rd in China.
  await page.clock.setFixedTime(new Date("2026-09-03T01:30:00Z"));
  await openHome(page);
  await page.getByRole("group", { name: "选一只熊猫" }).getByRole("button", { name: "喜伦" }).click();

  await expect(hero(page)).toContainText("第 3,652 天");
  await expect(hero(page)).toContainText("还有 1 天");
  await expect(hero(page)).toContainText("21:30大概在睡觉");
});

test("a panda chosen on its own page takes over the home page", async ({ page }) => {
  await page.goto("/zh/pandas/mei-xiang", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "设为我的熊猫" }).click();
  await expect(page.getByRole("button", { name: "我的熊猫", exact: true })).toBeVisible();

  await page.goto("/zh");
  await expect(page.getByRole("heading", { level: 1, name: "今天的美香" })).toBeVisible();
});

test("an unreadable stored choice leaves the page as a new visitor sees it", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, "{broken"), MY_PANDA_KEY);
  await openHome(page);
  await page.getByRole("button", { name: "就是它" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^今天的/ })).toBeVisible();
});

test("the birthday ring names the pandas born on a day, or the closest one", async ({ page }) => {
  await openHome(page);
  const section = page.locator("section", { has: page.getByRole("heading", { name: "哪只熊猫和你同一天生日？" }) });

  await section.getByRole("combobox", { name: "月" }).selectOption("9");
  await section.getByRole("combobox", { name: "日" }).selectOption("3");
  await expect(section).toContainText("你和喜伦同一天生日。");

  await section.getByRole("combobox", { name: "日" }).selectOption("5");
  await expect(section).toContainText("离你最近的是喜伦，只差 2 天。");
  await expect(section.getByRole("link", { name: "喜伦" })).toHaveAttribute("href", "/zh/pandas/xi-lun");
});

test("the face quiz reveals the answer and falls back to the game page", async ({ page }) => {
  await page.route("**/api/games/guess/question**", (route) => route.fulfill({
    json: {
      questionId: "00000000-0000-4000-8000-000000000901",
      imageUrl: "/brand/zhipanda-mark.svg",
      imageAlt: "",
      difficulty: "easy",
      options: [{ pandaId: "a", name: "美香" }, { pandaId: "b", name: "喜伦" }],
    },
  }));
  await page.route("**/api/games/guess/answer", (route) => route.fulfill({
    json: { correct: false, answer: { pandaId: "a", name: "美香", slug: "mei-xiang" }, recognitionTips: ["看眼斑的下角。"] },
  }));
  await page.goto("/zh");
  await page.getByRole("heading", { name: /你认得/ }).scrollIntoViewIfNeeded();
  await page.getByRole("group", { name: "选一个名字" }).getByRole("button", { name: "喜伦" }).click();
  await expect(page.getByRole("heading", { name: "这是美香" })).toBeVisible();
  await expect(page.getByText("看眼斑的下角。")).toBeVisible();

  await page.unrouteAll();
  await page.route("**/api/games/guess/question**", (route) => route.fulfill({ status: 503, json: {} }));
  await page.reload();
  await page.getByRole("heading", { name: /你认得/ }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("link", { name: "去认脸" })).toHaveAttribute("href", "/zh/games/guess");
});

test("the home search opens the panda list with the query", async ({ page }) => {
  await openHome(page);

  await page.getByRole("searchbox", { name: "搜索熊猫" }).fill("美香");
  await page.getByRole("searchbox", { name: "搜索熊猫" }).press("Enter");

  await expect(page).toHaveURL(/\/zh\/pandas\?q=%E7%BE%8E%E9%A6%99$/);
  await expect(page.getByTestId("atlas-result-summary")).toContainText("共找到 1 只");
});

test("the home core content works without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/zh");

  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeVisible();
  await expect(page.locator('a[href="/zh/pandas/mei-xiang"]').first()).toBeAttached();
  await expect(page.getByRole("link", { name: "去认脸" })).toBeVisible();
  await context.close();
});
