import { expect, test } from "@playwright/test";

test("a face on the map opens the card of the place", async ({ page }) => {
  await page.goto("/en/map");
  await expect(page.getByRole("heading", { level: 1, name: "Where pandas live" })).toBeVisible();

  await page.getByTestId("panda-map").getByRole("button", { name: "Ueno Zoo, 1 panda Tokyo", exact: true }).click();
  const card = page.getByRole("group", { name: "Ueno Zoo" });
  await expect(card.getByRole("link", { name: "Ri Ri" })).toHaveAttribute("href", "/en/pandas/ri-ri");
  await expect(card.getByRole("link", { name: "Plan a visit" })).toHaveAttribute("href", "/en/places/ueno-zoo#institution-visit");
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toHaveCount(0);
});

test("the slider moves every clock on the map, and comes back", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-21T04:00:00Z"));
  await page.goto("/zh/map");
  const map = page.getByTestId("panda-map");
  await expect(map.getByText("12:00")).toBeVisible();
  await map.getByRole("button", { name: /^上野动物园/ }).click();
  await expect(map.getByText("现在 13:00，大概在睡觉")).toBeVisible();

  const slider = map.getByRole("slider", { name: "往后看几个小时" });
  await slider.fill("8");
  await expect(slider).toHaveAttribute("aria-valuetext", "8 小时后，北京时间 20:00");
  await expect(map.getByText("那时 21:00，大概在睡觉")).toBeVisible();
  await map.getByRole("button", { name: "回到现在" }).click();
  await expect(map.getByText("12:00")).toBeVisible();
});

test("the nearest pandas follow the city, and the visitor's own position when it is given", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 38.9, longitude: -77 });
  await page.goto("/en/map", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Tokyo", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "The pandas nearest to Tokyo are at Ueno Zoo" })).toBeVisible();
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "The pandas nearest to you are at Zoo Atlanta" })).toBeVisible();
});

test("every place on the map is linked without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/zh/map");
  await page.getByText("按名字看全部").click();
  await expect(page.getByRole("listitem").getByRole("link", { name: "上野动物园", exact: true })).toHaveAttribute("href", "/zh/places/ueno-zoo");
  await context.close();
});

test("on a phone the arrow keys move the map", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/zh/map");
  const pan = page.getByTestId("panda-map-pan");
  await expect(pan).toHaveAttribute("tabindex", "0");
  await expect.poll(() => pan.evaluate((element) => element.scrollLeft)).toBeGreaterThan(300);
  const before = await pan.evaluate((element) => element.scrollLeft);
  await pan.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => pan.evaluate((element) => element.scrollLeft)).toBeLessThan(before);
});
