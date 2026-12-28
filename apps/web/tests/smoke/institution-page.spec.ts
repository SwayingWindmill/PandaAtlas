import { expect, test } from "@playwright/test";

test("an institution page shows its pandas, visit guide and sources", async ({ page }) => {
  const response = await page.goto("/en/institutions/smithsonian-national-zoo");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Washington" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Watch the official live cam" })).toHaveAttribute("href", "https://nationalzoo.si.edu/webcams/panda-cam");
  await expect(page.getByText("No giant pandas live here right now.")).toBeVisible();

  const guide = page.getByTestId("institution-visit-guide");
  await expect(guide.getByText("Usually 8 a.m. to 4 p.m., last entry 3 p.m.")).toBeVisible();
  await expect(guide.getByRole("heading", { level: 2, name: "When to go" })).toBeVisible();
  await expect(guide.getByText("Get in from 8:00 to 15:00")).toBeVisible();
  await expect(page.getByText("Metro Red Line")).toBeVisible();
  await expect(page.getByText(/checked on 23 October 2026/)).toBeVisible();

  await expect(page.getByRole("link", { name: "Mei Xiang" })).toHaveAttribute("href", "/en/pandas/mei-xiang");
});

test("the first screen tells whether the gate is open there, not here", async ({ page }) => {
  // 9:30 in the evening in Beijing, 8:30 in the morning in Washington.
  await page.clock.setFixedTime(new Date("2026-12-28T13:30:00Z"));
  await page.goto("/zh/institutions/smithsonian-national-zoo");
  await expect(page.getByText("现在开着，15:00 停止入园")).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-28T20:30:00Z"));
  await page.reload();
  await expect(page.getByText("今天已经停止入园")).toBeVisible();
});

test("a place somebody wants to go to is kept on the page of their own things", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-28T13:30:00Z"));
  await page.goto("/zh/institutions/smithsonian-national-zoo");
  const want = page.getByRole("button", { name: "想去" });
  // The state of the gate is worked out in the browser, so once it shows, the page answers clicks.
  await expect(page.getByText("现在开着，15:00 停止入园")).toBeVisible();
  await want.click();
  await expect(page.getByRole("button", { name: "已经记下了" })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/zh/me");
  await expect(page.getByRole("region", { name: "想去的地方" }).getByRole("link", { name: "华盛顿国家动物园" })).toHaveAttribute("href", "/zh/places/smithsonian-national-zoo");
});

test("a facility's place page moves to its institution page; other places stay", async ({ page }) => {
  const moved = await page.request.get("/zh/places/smithsonian-national-zoo?from=map", { maxRedirects: 0 });
  expect(moved.status()).toBe(308);
  expect(new URL(moved.headers().location ?? "", "http://localhost").pathname + new URL(moved.headers().location ?? "", "http://localhost").search)
    .toBe("/zh/institutions/smithsonian-national-zoo?from=map");

  const kept = await page.request.get("/zh/places/zoo-atlanta", { maxRedirects: 0 });
  expect(kept.status()).toBe(200);
  expect((await page.request.get("/zh/institutions/no-such-zoo", { maxRedirects: 0 })).status()).toBe(404);
});
