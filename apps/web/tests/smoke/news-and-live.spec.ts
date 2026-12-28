import { expect, test } from "@playwright/test";

test("the news page counts the days of what is going on", async ({ page }) => {
  await page.goto("/zh/news");
  await expect(page.getByRole("heading", { level: 1, name: "近况" })).toBeVisible();
  const waiting = page.getByRole("region", { name: "回来了，还不能见" });
  await expect(waiting.getByRole("link", { name: "喜伦" })).toHaveAttribute("href", "/zh/pandas/xi-lun");
  await expect(waiting).toContainText("隔离第 4 天");
  await expect(waiting).toContainText("至少 30 天");

  const flow = page.getByRole("region", { name: "这一年的事" });
  await expect(flow.getByRole("heading", { name: "喜伦搬了新家" })).toBeVisible();
  await expect(flow.getByRole("link", { name: "出处，亚特兰大动物园" })).toHaveAttribute("href", "https://zooatlanta.org/");
});

test("news that was written in Chinese only says so to screen readers", async ({ page }) => {
  await page.goto("/en/news");
  const flow = page.getByRole("region", { name: "The past year" });
  await expect(flow.getByRole("heading", { name: "Xi Lun: In a new home" })).toBeVisible();
  await expect(flow.locator("li", { hasText: "在雪地里打滚" }).locator("[lang='zh-CN']")).toHaveCount(1);
});

test("a visitor sees only the news of their own panda", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("zhipanda:my-panda:v1", JSON.stringify({ slug: "ri-ri", nameZh: "力力", nameEn: "Ri Ri", since: "2026-01-01" })));
  await page.goto("/zh/news");
  const flow = page.getByRole("region", { name: "这一年的事" });
  await flow.getByRole("button", { name: "力力的" }).click();
  await expect(flow.getByRole("heading", { level: 4 })).toHaveText(["力力在雪地里打滚"]);
});

test("the live page tells which camera is on, by the clock of each zoo", async ({ page }) => {
  // 17:00 in Beijing; the American zoos are asleep.
  await page.clock.setFixedTime(new Date("2026-12-28T09:00:00Z"));
  await page.goto("/zh/live");
  const cams = page.getByRole("group", { name: "选一路直播" });
  await expect(page.getByText("现在 17:00，2 路正在直播")).toBeVisible();
  await expect(cams.getByRole("button", { name: /成都基地/ })).toHaveAttribute("aria-pressed", "true");
  await expect(cams.getByRole("button", { name: /华盛顿/ })).toContainText("今晚 20:00 开始");

  await cams.getByRole("button", { name: /华盛顿/ }).click();
  await expect(page.getByRole("link", { name: "去动物园官网看" })).toHaveAttribute("href", "https://nationalzoo.si.edu/webcams/panda-cam");

  await page.clock.setFixedTime(new Date("2026-12-28T15:30:00Z"));
  await page.reload();
  await expect(page.getByText("现在 23:30，5 路正在直播")).toBeVisible();
  await expect(cams.getByRole("button", { name: /华盛顿/ })).toHaveAttribute("aria-pressed", "true");
});

test("the retired calendar leads to the news", async ({ request }) => {
  const moved = await request.get("/zh/moments?year=2026", { maxRedirects: 0 });
  expect(moved.status()).toBe(308);
  expect(new URL(moved.headers().location ?? "", "http://localhost").pathname).toBe("/zh/news");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/zh/news");
  expect(sitemap).toContain("/en/live");
  expect(sitemap).not.toContain("/moments");
});
