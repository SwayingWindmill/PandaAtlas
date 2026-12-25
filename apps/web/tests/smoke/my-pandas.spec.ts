import { expect, test, type Page } from "@playwright/test";

import { isDeployedFeatureEnabled } from "../fixtures/deployment-features";

const engagementEnabled = isDeployedFeatureEnabled("engagement");
const XI_LUN = "00000000-0000-4000-8000-000000000101";
const RECENT_KEY = "panda-atlas:profile-preferences";

async function mockAccount(page: Page, reads: Record<string, unknown[]> | null) {
  await page.route("**/api/identity/session", (route) => reads
    ? route.fulfill({ json: { accountId: "11111111-1111-1111-1111-111111111111", aal: "aal1", capabilities: [] } })
    : route.fulfill({ status: 401, json: { detail: "Authentication required" } }));
  await page.route("**/api/engagement/**", (route) => {
    const read = new URL(route.request().url()).pathname.split("/").at(-1)!;
    return route.fulfill({ json: { items: reads?.[read] ?? [] } });
  });
}

async function pandaId(page: Page, slug: string): Promise<string> {
  const response = await page.request.get(`/api/panda-faces?ids=${slug}&locale=en`);
  return ((await response.json()) as { faces: Array<{ id: string }> }).faces[0]!.id;
}

test("without a panda or an account the page says how to begin", async ({ page }) => {
  await mockAccount(page, null);
  await page.goto("/zh/me");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "我的熊猫" })).toBeVisible();
  await expect(main.getByRole("link", { name: "选一只熊猫" })).toHaveAttribute("href", "/zh");
  await expect(main.getByRole("link", { name: "去认脸" })).toHaveAttribute("href", "/zh/games/guess");
  if (engagementEnabled) {
    await expect(main.getByRole("link", { name: "登录" })).toHaveAttribute("href", "/auth/login?next=%2Fzh%2Fme");
  }
  await expect(main.getByRole("heading", { name: "最近看过" })).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.zhipanda.com/zh/me");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the chosen panda stands on top with its day", async ({ page }) => {
  await mockAccount(page, null);
  await page.goto("/en/pandas/xi-lun");
  // The button answers once the page's script has loaded.
  await expect(async () => {
    const choose = page.getByRole("button", { name: "Make this my panda" });
    if (await choose.isVisible()) await choose.click();
    await expect(page.getByRole("button", { name: "My panda", exact: true })).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.goto("/en/me");
  await expect(page.getByRole("heading", { level: 1, name: "My Xi Lun" })).toBeVisible();
  await expect(page.getByRole("main").getByText(/^Day [\d,]+$/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Meet Xi Lun" })).toHaveAttribute("href", "/en/pandas/xi-lun");
});

test("a chosen panda that is no longer published makes room for another", async ({ page }) => {
  await mockAccount(page, null);
  await page.addInitScript(() => localStorage.setItem("zhipanda:my-panda:v1", JSON.stringify({ slug: "gone", nameZh: "不在了", nameEn: "Gone", photo: null, focus: null })));
  await page.goto("/en/me");
  await expect(page.getByText("We no longer have a page for Gone. Choose another panda.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "My Pandas" })).toBeVisible();
});

test("faces named right and pandas looked at come from this browser", async ({ page }) => {
  await mockAccount(page, null);
  await page.goto("/en/me");
  await page.evaluate(({ id, key }) => {
    localStorage.setItem("zhipanda:faces:v1", JSON.stringify({
      known: [id],
      missed: [{ locale: "en", due: 0, question: { questionId: "q", imageUrl: "/x.png", options: [] } }],
    }));
    localStorage.setItem(key, JSON.stringify({ version: 1, saved: [], recent: [{ id: "mei-xiang", at: "2026-07-20T00:00:00.000Z" }] }));
  }, { id: XI_LUN, key: RECENT_KEY });
  await page.reload();
  await expect(page.getByRole("list", { name: "Pandas I know" }).getByRole("link", { name: "Xi Lun" })).toHaveAttribute("href", "/en/pandas/xi-lun");
  await expect(page.getByText("One face you missed is waiting for another try.")).toBeVisible();

  const recent = page.getByRole("list", { name: "Looked at lately" });
  await expect(recent.getByRole("link", { name: "Mei Xiang" })).toHaveAttribute("href", "/en/pandas/mei-xiang");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(recent).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Looked at lately" })).toBeFocused();

  await page.goto("/en/pandas/xi-lun");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_KEY)).toContain(XI_LUN);
});

test("favorites and pandas seen in person come from the account", async ({ page }) => {
  test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
  const meiXiang = await pandaId(page, "mei-xiang");
  await mockAccount(page, {
    favorites: [{ pandaId: XI_LUN, favoritedAt: "2026-07-18T00:00:00.000Z" }],
    "seen-pandas": [{ seenId: "s", pandaId: meiXiang, seenOn: "2025-10-02" }],
  });
  await page.goto("/zh/me");
  await expect(page.getByRole("list", { name: "收藏的熊猫" }).getByRole("link", { name: /喜伦.*生日/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "见过的熊猫" }).getByRole("link", { name: /美香.*2025年10月2日/ })).toBeVisible();
});

test("only faces named right count as known, and a failed read says so", async ({ page }) => {
  test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
  const attempt = (selectedPandaId: string, correct: boolean) => ({ attemptId: selectedPandaId, questionId: "q", selectedPandaId, correct, attemptedAt: "2026-07-18T00:00:00.000Z" });
  await mockAccount(page, { "game-attempts": [attempt(XI_LUN, true), attempt(await pandaId(page, "mei-xiang"), false)] });
  await page.goto("/zh/me");
  const known = page.getByRole("list", { name: "认识的熊猫" });
  await expect(known.getByRole("link", { name: "喜伦" })).toBeVisible();
  await expect(known.getByRole("link")).toHaveCount(1);
  await expect(page.getByText("已经认识 1 只了。")).toBeVisible();

  await page.route("**/api/engagement/game-attempts", (route) => route.fulfill({ status: 503, json: {} }));
  await page.reload();
  await expect(page.getByText("账号里存的脸暂时读不出来。")).toBeVisible();
  await expect(page.getByText("认对一张脸，那只熊猫就会到这里来。")).toHaveCount(0);
});

test("the panda stays on top when its card cannot be read", async ({ page }) => {
  await mockAccount(page, null);
  await page.addInitScript(() => localStorage.setItem("zhipanda:my-panda:v1", JSON.stringify({ slug: "xi-lun", nameZh: "喜伦", nameEn: "Xi Lun", photo: null, focus: null })));
  let broken = true;
  await page.route("**/api/my-panda/**", (route) => broken ? route.fulfill({ status: 503, json: {} }) : route.continue());
  await page.goto("/zh/me");
  await expect(page.getByRole("heading", { level: 1, name: "我的喜伦" })).toBeVisible();
  await expect(page.getByText("它今天的情况没读出来。")).toBeVisible({ timeout: 15_000 });
  broken = false;
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.getByRole("main").getByText(/^第 [\d,]+ 天$/)).toBeVisible();
});

test("a collection takes pandas in and gives them back", async ({ page }) => {
  test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
  const collection = { collectionId: "c1", name: "成都想见的", pandaIds: [] as string[], createdAt: "", updatedAt: "" };
  await mockAccount(page, { favorites: [{ pandaId: XI_LUN, favoritedAt: "2026-07-18T00:00:00.000Z" }], collections: [collection] });
  await page.route(`**/api/engagement/collections/c1/**`, (route) => {
    collection.pandaIds = route.request().method() === "DELETE" ? [] : [XI_LUN];
    return route.fulfill({ json: collection });
  });
  await page.goto("/zh/me/collections");
  await expect(page.getByText("这个合集还是空的。")).toBeVisible();
  await page.getByText("放进熊猫").click();
  await page.getByRole("button", { name: "把喜伦放进成都想见的" }).click();
  await expect(page.getByRole("list", { name: "成都想见的" }).getByRole("link", { name: "喜伦" })).toBeVisible();
  await page.getByRole("button", { name: "把喜伦从成都想见的里拿出来" }).click();
  await expect(page.getByText("这个合集还是空的。")).toBeVisible();
});

test("the faces endpoint refuses a request without usable IDs", async ({ request }) => {
  expect((await request.get("/api/panda-faces?ids=")).status()).toBe(400);
  expect((await request.get(`/api/panda-faces?ids=${Array.from({ length: 25 }, (_, index) => `p${index}`).join(",")}`)).status()).toBe(400);
  expect(await (await request.get("/api/panda-faces?ids=nobody")).json()).toEqual({ faces: [] });
});

test("signed-out Favorite goes directly to OTP", async ({ page }) => {
  test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
  await mockAccount(page, null);
  await page.goto("/en/pandas/mei-xiang");
  await page.getByRole("button", { name: "Favorite Mei Xiang" }).click();
  await expect(page).toHaveURL(/\/auth\/login\?next=%2Fen%2Fpandas%2Fmei-xiang$/);
});

test("reflows at 320 CSS pixels", async ({ page }) => {
  await mockAccount(page, null);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/zh/me");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("says why nothing is there", async ({ page }) => {
    await page.goto("/en/me");
    await expect(page.locator("main noscript p")).toHaveText("This page needs JavaScript.");
  });
});
