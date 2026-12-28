import { expect, test } from "@playwright/test";

test("Family Stories preserve declared scope and relationship status", async ({ page }) => {
  await page.goto("/zh/families/smithsonian-generations");

  await expect(page.getByRole("heading", { level: 1, name: "从美香到宝力" })).toBeVisible();
  await expect(page.getByText(/明确声明的部分范围/)).toBeVisible();
  // Members, events and sources resolve through the V2 API; unpublished references are left out.
  await expect(page.getByRole("link", { name: "美香" }).first()).toHaveAttribute("href", "/zh/pandas/mei-xiang");
  await expect(page.locator("#evidence").getByText("event-smithsonian-departure-2023", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "History of Giant Pandas at the Smithsonian's National Zoo" })).toBeVisible();

  await page.goto("/en/families/ueno-twins");
  await expect(page.getByRole("heading", { level: 1, name: "The Ueno twin family" })).toBeVisible();
  await expect(page.getByText(/complete for its declared scope/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ri Ri" }).first()).toHaveAttribute("href", "/en/pandas/ri-ri");
});

test("a panda page leads to the story of its family", async ({ page }) => {
  await page.goto("/en/pandas/ri-ri");
  await expect(page.getByRole("link", { name: "The Ueno twin family" })).toHaveAttribute(
    "href",
    "/en/families/ueno-twins",
  );
});

test("public experience pages remain readable at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });

  for (const path of [
    "/zh/families/smithsonian-generations",
    "/en/families/ueno-twins",
  ]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  }
});

test("public experience core content works without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("/en/families/ueno-twins");
  await expect(page.getByRole("heading", { level: 1, name: "The Ueno twin family" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Ri Ri");

  await context.close();
});
