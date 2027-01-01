import { expect, test } from "@playwright/test";

test("the address holds what is asked for, in both languages", async ({ page }) => {
  await page.goto("/en/search?q=mei");
  await expect(page.getByRole("option", { name: /Mei Xiang/ })).toHaveAttribute("href", "/en/pandas/mei-xiang");
  await expect(page.getByRole("banner").getByRole("link", { name: "中文", exact: true })).toHaveAttribute("href", "/zh/search?q=mei");

  await page.getByRole("combobox").fill("tuan tuan");
  await expect(page).toHaveURL(/\/en\/search\?q=tuan%20tuan$/);
  await expect(page.getByRole("option", { name: /Tuan Tuan/ })).toBeVisible();
});

test("the slash key opens the search, and the keyboard leads to a place or a panda", async ({ page }) => {
  await page.goto("/zh/about", { waitUntil: "networkidle" });
  await page.keyboard.press("/");
  const dialog = page.getByRole("dialog", { name: "找熊猫" });
  const field = dialog.getByRole("combobox");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");

  await field.fill("mx");
  await expect(dialog.getByRole("option", { selected: true })).toContainText("美香");
  // Its one child in the records is not confirmed, so no family is told here.
  await expect(dialog.getByRole("heading", { name: "美香的家人" })).toHaveCount(0);

  await field.fill("动物园");
  await expect(dialog.getByRole("option").nth(1)).toBeVisible();
  await field.press("ArrowDown");
  const second = dialog.getByRole("option").nth(1);
  await expect(second).toHaveAttribute("aria-selected", "true");
  const href = await second.getAttribute("href");
  await field.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(dialog).toHaveCount(0);
});

test("half-written pinyin is not asked for", async ({ page }) => {
  await page.goto("/zh/search?q=美香", { waitUntil: "networkidle" });
  const field = page.getByRole("combobox");
  await expect(page.getByRole("option")).toHaveCount(1);
  await field.press("End");
  const typing = await page.context().newCDPSession(page);
  await typing.send("Input.imeSetComposition", { text: "ri", selectionStart: 2, selectionEnd: 2 });
  await expect(field).toHaveValue("美香ri");
  await expect(page.getByRole("option")).toHaveCount(1);
  await typing.send("Input.insertText", { text: "团" });
  await expect(page.getByRole("status")).toContainText("没有叫「美香团」的。");
});

test("says when nobody has the name, and who sounds like it", async ({ page }) => {
  await page.goto("/zh/search?q=美大");
  await expect(page.getByRole("status")).toHaveText("没有叫「美大」的。是不是找它们？");
  await expect(page.getByRole("option", { name: /美香/ })).toBeVisible();

  await page.getByRole("combobox").fill("zzzz");
  await expect(page.getByRole("status")).toHaveText("没有叫「zzzz」的。");
  await expect(page.getByRole("link", { name: "看着照片找" })).toHaveAttribute("href", "/zh/pandas");
});

test("a list that cannot be read can be asked for again", async ({ page }) => {
  let broken = true;
  await page.route("**/api/site-search**", (route) => (broken ? route.fulfill({ status: 503 }) : route.continue()));
  await page.goto("/zh/search?q=美香");
  await expect(page.getByText("熊猫们暂时没读出来。")).toBeVisible();
  broken = false;
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.getByRole("option", { name: /美香/ })).toBeVisible();
});

test("going back to the search finds it as it was left", async ({ page }) => {
  await page.goto("/zh/search?q=动物园", { waitUntil: "networkidle" });
  await page.getByRole("combobox").fill("美香");
  await page.getByRole("option", { name: /美香/ }).click();
  await expect(page).toHaveURL(/\/zh\/pandas\/mei-xiang$/);
  await page.goBack();
  await expect(page.getByRole("combobox")).toHaveValue("美香");
  await expect(page.getByRole("option")).toHaveCount(1);
});

test("in a narrow window the list stays still under the mouse", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/zh/search?q=动物园", { waitUntil: "networkidle" });
  const first = page.getByRole("option").first();
  await expect(first).toHaveAttribute("aria-selected", "true");
  await page.getByRole("option").nth(1).hover();
  await expect(first).toHaveAttribute("aria-selected", "true");
});

test("the search closes with its page, and stays open when a panda opens in another tab", async ({ page, context }) => {
  await page.goto("/zh/about", { waitUntil: "networkidle" });
  await page.getByRole("contentinfo").getByRole("link", { name: "熊猫", exact: true }).click();
  await expect(page).toHaveURL(/\/zh\/pandas$/);
  await page.waitForLoadState("networkidle");
  await page.getByRole("banner").getByRole("button", { name: "搜索" }).click();
  const dialog = page.getByRole("dialog", { name: "找熊猫" });
  await dialog.getByRole("combobox").fill("美香");
  const opened = context.waitForEvent("page");
  await dialog.getByRole("option", { name: /美香/ }).click({ modifiers: ["ControlOrMeta"] });
  await (await opened).close();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/zh\/about$/);
  await expect(dialog).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/\/zh\/pandas$/);
  await expect(page.getByRole("main")).toBeVisible();
  await expect(dialog).toHaveCount(0);
});
