import { expect, test } from "@playwright/test";

test("shows the parents and cubs of the panda in the address", async ({ page }) => {
  await page.goto("/zh/families?focus=tai-shan", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("泰山一家");

  await page.getByRole("region", { name: /一家$/ }).getByRole("link", { name: /^美香/ }).first().click();
  await expect(page).toHaveURL(/\/zh\/families\?focus=mei-xiang$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("美香一家");
  await expect(page.getByRole("region", { name: /一家$/ }).getByRole("link", { name: /^泰山/ })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("泰山一家");
});

test("finds a panda by its name in the other language", async ({ page }) => {
  await page.goto("/zh/families?focus=tai-shan", { waitUntil: "networkidle" });
  await page.getByRole("combobox", { name: "换一只熊猫" }).fill("Mei Xiang");
  await page.getByRole("option", { name: /美香/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("美香一家");
});

test("coming back from a profile shows the family that was open", async ({ page }) => {
  test.slow();
  await page.goto("/zh/families?focus=tai-shan", { waitUntil: "networkidle" });
  const title = page.getByRole("heading", { level: 1 });
  await page.getByRole("region", { name: /一家$/ }).getByRole("link", { name: /^美香/ }).first().click();
  await expect(title).toHaveText("美香一家");
  await page.getByRole("link", { name: "看美香的资料" }).click();
  // The development server compiles that page first.
  await expect(page.getByTestId("panda-profile")).toBeVisible({ timeout: 25_000 });

  await page.goBack();
  await expect(page).toHaveURL(/focus=mei-xiang$/);
  await expect(title).toHaveText("美香一家");
  // A mark for what is not confirmed does not depend on the lines of the drawing.
  await expect(page.getByTestId("family-tree").getByRole("link", { name: /^泰山/ })).toHaveAttribute("data-unsure", "");
});

test("keeps the links from the old family tree working", async ({ page }) => {
  await page.goto("/en/families?view=lineage&focus=mei-xiang&descendants=1");
  await expect(page).toHaveURL(/\/en\/families\?focus=mei-xiang$/);
});

test("standalone lineage routes stay retired", async ({ request }) => {
  for (const path of ["/lineage", "/en/lineage", "/zh/lineage"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(404);
  }
});
