import { expect, test } from "@playwright/test";

test("normalizes unsupported and invalid URL state instead of silently retaining it", async ({ page }) => {
  await page.goto("/en/pandas?status=invalid&page=0&unsupported=value");

  await expect(page).toHaveURL(/\/en\/pandas$/);
  await expect(page.getByTestId("atlas-result-summary")).toContainText("3 pandas found");
});

test("preserves compatible discovery state across the locale switch", async ({ page }) => {
  await page.goto("/zh/pandas?q=mei&sex=female&sort=name");

  await expect(page.getByRole("banner").getByRole("link", { name: "EN English", exact: true })).toHaveAttribute(
    "href",
    "/en/pandas?q=mei&sex=female&sort=name",
  );
});

test("submits native filters from the keyboard and canonicalizes default values", async ({ page }) => {
  await page.goto("/zh/pandas");
  const status = page.getByLabel("状态");

  await status.focus();
  await expect(status).toBeFocused();
  await status.selectOption("alive");
  await page.getByRole("button", { name: "应用筛选" }).press("Enter");

  await expect(page).toHaveURL(/\/zh\/pandas\?status=alive$/);
  await expect(page.getByTestId("atlas-result-summary")).toContainText("共找到");
  await expect(page.getByLabel("状态")).toHaveValue("alive");
});

test("renders searchable results without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/en/pandas?q=mei+xiang");

  await expect(page.getByTestId("localized-pandas-page")).toBeVisible();
  await expect(page.getByRole("link", { name: /Mei Xiang/ })).toHaveAttribute("href", "/en/pandas/mei-xiang");
  await context.close();
});

test("submits and resets filters without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/en/pandas");

  await page.getByLabel("Status").selectOption("alive");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/\/en\/pandas\?status=alive$/);
  await expect(page.getByLabel("Status")).toHaveValue("alive");

  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/en\/pandas$/);
  await expect(page.getByLabel("Status")).toHaveValue("all");
  await context.close();
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  for (const path of ["/zh/pandas?status=alive", "/en/pandas?status=alive"]) {
    test(`wraps all filter controls inside ${viewport.width}x${viewport.height} viewport on ${path}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);

      const measurements = await page.evaluate(() => {
        const fieldset = document.querySelector("fieldset");
        const container = fieldset?.querySelector(":scope > div");
        if (!fieldset || !container) throw new Error("Missing filter fieldset or container");

        const fieldsetStyle = getComputedStyle(fieldset);
        const controls = Array.from(container.children).map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            text: element.textContent?.trim() ?? "",
            left: rect.left,
            right: rect.right,
          };
        });

        return {
          position: fieldsetStyle.position,
          scrollWidth: container.scrollWidth,
          clientWidth: container.clientWidth,
          viewportWidth: window.innerWidth,
          controls,
        };
      });

      expect(measurements.position).toBe("static");
      expect(measurements.scrollWidth).toBeLessThanOrEqual(measurements.clientWidth);
      expect(measurements.controls).toHaveLength(6);
      for (const control of measurements.controls) {
        expect(control.left).toBeGreaterThanOrEqual(0);
        expect(control.right).toBeLessThanOrEqual(measurements.viewportWidth + 0.5);
      }
    });
  }
}
