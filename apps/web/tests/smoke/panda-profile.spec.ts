import { expect, test } from "@playwright/test";

test("a panda page shows the panda today, its life, its photos and where the facts come from", async ({ page }) => {
  // 22 July 2026 at noon in Washington and in China: Mei Xiang turns 28.
  await page.clock.setFixedTime(new Date("2026-07-22T04:00:00Z"));
  await page.goto("/zh/pandas/mei-xiang");

  await expect(page.getByRole("heading", { level: 1, name: "美香" })).toBeVisible();
  await expect(page.getByTestId("panda-photo").getByRole("img", { name: "美香的照片 1" })).toBeVisible();
  await expect(page.getByTestId("panda-photo")).toContainText("照片来自 Fixture Photographer");
  await expect(page.getByText("28 岁")).toBeVisible();
  await expect(page.getByText("就是今天")).toBeVisible();

  const life = page.getByTestId("panda-life").getByRole("listitem");
  await expect(life).toHaveText([/1998出生/, /2000搬到史密森国家动物园/, /2023离开史密森国家动物园/]);

  await expect(page.getByTestId("panda-photos").getByRole("img")).toHaveCount(1);
  await page.getByText("资料来自 1 处").click();
  await expect(page.getByRole("link", { name: /History of Giant Pandas/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "看这一天" })).toHaveAttribute("href", "/zh/birthdays#07-22");
});

test("a mother only the panda's own record names is shown as unconfirmed and leads to her page", async ({ page }) => {
  await page.goto("/zh/pandas/tai-shan");

  const mother = page.getByTestId("panda-family").getByRole("listitem");
  await expect(mother).toHaveText(/美香妈妈待确认/);
  await mother.getByRole("link").click();
  await expect(page).toHaveURL(/\/zh\/pandas\/mei-xiang$/);
});
