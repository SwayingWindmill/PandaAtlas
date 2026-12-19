import { expect, test } from "@playwright/test";

test("the panda map lists every place with pandas and opens a place card from its dot", async ({ page }) => {
  await page.goto("/en/map");
  await expect(page.getByRole("heading", { level: 1, name: "Where pandas live" })).toBeVisible();
  await expect(page.getByText("Giant pandas live in 2 places around the world, 2 of them outside China.")).toBeVisible();

  const list = page.locator("#map-places");
  await expect(list.getByRole("link", { name: /Smithsonian's National Zoo.*No pandas right now/ }))
    .toHaveAttribute("href", "/en/institutions/smithsonian-national-zoo");
  await expect(list.getByRole("link", { name: /Ueno Zoo.*Ri Ri/ })).toHaveAttribute("href", "/en/places/ueno-zoo");

  // Before hydration a dot is a plain link to its place; wait so the click opens the card instead.
  await page.waitForLoadState("networkidle");
  await page.getByTestId("panda-world-map").getByRole("link", { name: "Ueno Zoo, 1 panda" }).click();
  const card = page.getByRole("dialog", { name: "Ueno Zoo" });
  await expect(card.getByRole("link", { name: /Ueno Zoo/ })).toHaveAttribute("href", "/en/places/ueno-zoo");
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toHaveCount(0);
});

test("the panda map works without JavaScript: dots are links to their place", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/zh/map");
  await expect(page.getByTestId("panda-world-map").getByRole("link", { name: "上野动物园，1 只熊猫" }))
    .toHaveAttribute("href", "/zh/places/ueno-zoo");
  await context.close();
});

for (const { path, panLeftLabel, centerChinaLabel, panRightLabel } of [
  { path: "/en/map", panLeftLabel: "Pan left", centerChinaLabel: "Center on China", panRightLabel: "Pan right" },
  { path: "/zh/map", panLeftLabel: "向左移动", centerChinaLabel: "回到中国", panRightLabel: "向右移动" },
]) {
  test(`mobile panda map exposes visible scrollbar, keyboard panning, and pan buttons on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await page.waitForLoadState("networkidle");

    const stage = page.getByTestId("panda-world-map-stage");
    await expect(stage).toHaveAttribute("tabindex", "0");
    await expect(stage).toHaveAttribute("role", "region");

    const stageInfo = await stage.evaluate((element) => ({
      scrollbarWidth: getComputedStyle(element).scrollbarWidth,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      scrollLeft: element.scrollLeft,
    }));
    expect(stageInfo.scrollbarWidth).not.toBe("none");
    expect(stageInfo.scrollWidth).toBeGreaterThan(stageInfo.clientWidth);

    // Tab order reaches .stage before the first map marker link.
    const tabOrderBeforeMarker = await page.evaluate(() => {
      const mapEl = document.querySelector('[data-testid="panda-world-map"]');
      if (!mapEl) return false;
      const focusables = Array.from(mapEl.querySelectorAll<HTMLElement>('[tabindex="0"], a[href]'));
      return focusables[0]?.getAttribute("data-testid") === "panda-world-map-stage";
    });
    expect(tabOrderBeforeMarker).toBe(true);

    // Keyboard ArrowLeft and ArrowRight pan horizontally when .stage has focus.
    await stage.focus();
    await expect(stage).toBeFocused();
    const initialScrollLeft = await stage.evaluate((el) => el.scrollLeft);

    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeLessThan(initialScrollLeft);
    const afterLeftKey = await stage.evaluate((el) => el.scrollLeft);

    await page.keyboard.press("ArrowRight");
    await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeGreaterThan(afterLeftKey);

    // Pan buttons scroll to edges and disable at respective edges.
    const panLeft = page.getByRole("button", { name: panLeftLabel });
    const centerChina = page.getByRole("button", { name: centerChinaLabel });
    const panRight = page.getByRole("button", { name: panRightLabel });

    await expect(panLeft).toBeVisible();
    await expect(centerChina).toBeVisible();
    await expect(panRight).toBeVisible();

    for (let step = 0; step < 5; step += 1) {
      if (await panLeft.isDisabled()) break;
      const before = await stage.evaluate((el) => el.scrollLeft);
      await panLeft.click();
      await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeLessThan(before);
    }
    await expect(panLeft).toBeDisabled();
    await expect(panRight).toBeEnabled();
    expect(await stage.evaluate((el) => el.scrollLeft)).toBeLessThanOrEqual(1);

    await centerChina.click();
    await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
    await expect(panLeft).toBeEnabled();

    for (let step = 0; step < 5; step += 1) {
      if (await panRight.isDisabled()) break;
      const before = await stage.evaluate((el) => el.scrollLeft);
      await panRight.click();
      await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeGreaterThan(before);
    }
    await expect(panRight).toBeDisabled();
    await expect(panLeft).toBeEnabled();
  });
}
