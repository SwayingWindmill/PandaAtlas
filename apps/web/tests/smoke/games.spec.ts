import { expect, test, type Page } from "@playwright/test";

import { isDeployedFeatureEnabled } from "../fixtures/deployment-features";

const engagementEnabled = isDeployedFeatureEnabled("engagement");
const XI_LUN_ID = "00000000-0000-4000-8000-000000000101";

async function signIn(page: Page) {
  await page.route("**/api/identity/session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ accountId: "11111111-1111-1111-1111-111111111111", aal: "aal1", capabilities: [] }),
    });
  });
}

test("serves localized panda game routes and lists them in the sitemap", async ({ page, request }) => {
  for (const locale of ["zh", "en"] as const) {
    const hub = await request.get(`/${locale}/games`, { maxRedirects: 0 });
    const random = await request.get(`/${locale}/games/random`, { maxRedirects: 0 });
    const guess = await request.get(`/${locale}/games/guess`);
    const daily = await request.get(`/${locale}/games/daily`);
    expect(hub.status()).toBe(308);
    expect(hub.headers().location).toMatch(new RegExp(`/${locale}/games/guess$`));
    expect(daily.status()).toBe(200);
    expect(random.status()).toBe(307);
    expect(random.headers().location).toMatch(new RegExp(`/${locale}/pandas/[a-z0-9-]+$`));
    expect(guess.status()).toBe(200);
  }

  const sitemap = await request.get("/sitemap.xml");
  const xml = await sitemap.text();
  expect(xml).not.toContain("/zh/games<");
  expect(xml).not.toContain("/games/random");
  expect(xml).toContain("/en/games/guess");
  expect(xml).toContain("/zh/games/daily");
  expect(xml).toContain("/zh/birthdays");

  await page.goto("/zh/games/guess");
  await expect(page.getByRole("link", { name: "猜今天的熊猫" })).toHaveAttribute("href", "/zh/games/daily");
  const navigation = page.getByRole("navigation", { name: "主导航" });
  await expect(navigation.getByRole("link", { name: "认脸" })).toHaveAttribute("aria-current", "page");
  await page.goto("/zh/games/daily");
  await expect(navigation.getByRole("link", { name: "认脸" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("main").getByRole("link", { name: "去认脸" })).toHaveAttribute("href", "/zh/games/guess");
});

test("plays Daily Panda: a wrong guess reveals a clue, the right one gives the answer", async ({ page }) => {
  await page.goto("/zh/games/daily");
  await expect(page.getByText("性别：雌性")).toBeVisible();
  await expect(page.getByText("还能猜 6 次")).toBeVisible();

  await page.getByPlaceholder("输入熊猫名字").fill("美香");
  await page.getByRole("option", { name: /美香/ }).click();
  await expect(page.getByText("出生于 2016 年", { exact: true })).toBeVisible();
  await expect(page.getByText("性别相同 · TA 出生更晚")).toBeVisible();

  await page.getByPlaceholder("输入熊猫名字").fill("喜伦");
  await page.getByRole("option", { name: /喜伦/ }).click();
  await expect(page.getByRole("heading", { level: 3, name: "猜对了！用了 2 次。" })).toBeVisible();
  await expect(page.getByRole("link", { name: "打开熊猫资料" })).toHaveAttribute("href", "/zh/pandas/xi-lun");
  await expect(page.getByRole("img", { name: "TA 的公开照片" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 3, name: "猜对了！用了 2 次。" })).toBeVisible();
});

test("saves a finished Daily Panda to the pandas I know", async ({ page }) => {
  test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
  await signIn(page);
  const saved: unknown[] = [];
  await page.route("**/api/engagement/daily-panda-results", async (route) => {
    saved.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ saved: true }) });
  });

  await page.goto("/zh/games/daily");
  await page.getByPlaceholder("输入熊猫名字").fill("喜伦");
  await page.getByRole("option", { name: /喜伦/ }).click();
  await page.getByRole("button", { name: "存到我的熊猫" }).click();

  await expect(page.locator("p", { hasText: "已经存到你认识的熊猫里。" })).toBeVisible();
  await expect(page.getByRole("link", { name: "看看我认识的熊猫" })).toHaveAttribute("href", "/zh/me#known");
  expect(saved).toEqual([{ guessPandaIds: [XI_LUN_ID] }]);
});
