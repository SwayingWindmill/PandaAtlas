import { expect, test, type Page } from "@playwright/test";

const MY_PANDA_KEY = "zhipanda:my-panda:v1";
const hero = (page: Page) => page.locator("section", { has: page.getByRole("heading", { level: 1 }) });

/** Day counts are worked out in the browser only, so once they show, the page answers clicks. */
async function openHome(page: Page) {
  await page.goto("/zh");
  await expect(hero(page)).toContainText("下个生日");
}

test("a new visitor picks a panda, and the home page and header remember it", async ({ page }) => {
  await openHome(page);

  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeVisible();
  const faces = page.getByRole("group", { name: "选一只熊猫" });
  await faces.getByRole("button", { name: "喜伦" }).click();
  await expect(faces.getByRole("button", { name: "喜伦" })).toHaveAttribute("aria-pressed", "true");
  await expect(hero(page).getByRole("img", { name: "喜伦" })).toHaveAttribute("src", /\/media\/pandas\/photos\/xi-lun\.png$/);
  await expect(hero(page)).toContainText("住在亚特兰大动物园。");

  await page.getByRole("button", { name: "就是它" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "今天的喜伦" })).toBeVisible();
  const header = page.getByRole("banner").getByRole("link", { name: "我的熊猫：喜伦" });
  await expect(header).toHaveAttribute("href", "/zh/me");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "今天的喜伦" })).toBeVisible();
  await expect(page.getByRole("link", { name: "看看喜伦" })).toHaveAttribute("href", "/zh/pandas/xi-lun");

  await page.getByRole("button", { name: "换一只" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeVisible();

  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1, name: "Xi Lun today" })).toBeVisible();
});

test("counts days, birthdays and the clock where the panda lives", async ({ page }) => {
  // 2 September 2026, 21:30 in Atlanta: the eve of Xi Lun's tenth birthday, already the 3rd in China.
  await page.clock.setFixedTime(new Date("2026-09-03T01:30:00Z"));
  await openHome(page);
  await page.getByRole("group", { name: "选一只熊猫" }).getByRole("button", { name: "喜伦" }).click();

  await expect(hero(page)).toContainText("第 3,652 天");
  await expect(hero(page)).toContainText("还有 1 天");
  await expect(hero(page)).toContainText("21:30大概在睡觉");
});

test("a panda chosen on its own page takes over the home page", async ({ page }) => {
  await page.goto("/zh/pandas/mei-xiang", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "设为我的熊猫" }).click();
  await expect(page.getByRole("button", { name: "我的熊猫", exact: true })).toBeVisible();

  await page.goto("/zh");
  await expect(page.getByRole("heading", { level: 1, name: "今天的美香" })).toBeVisible();
});

const chosenEarlier = { slug: "gone-panda", nameZh: "旧朋友", nameEn: "Old Friend", photo: null, focus: null };

function storeChoice(page: Page, panda: object) {
  return page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem("seeded")) localStorage.setItem(key!, value!);
    sessionStorage.setItem("seeded", "1");
  }, [MY_PANDA_KEY, JSON.stringify(panda)]);
}

for (const { slug, name, born, status } of [
  { slug: "tuan-tuan", name: "团团", born: "2004年9月1日", status: "生活状态已离世" },
  { slug: "tai-shan", name: "泰山", born: "2005年7月9日", status: null },
]) {
  test(`${slug}, not known to be alive, gets no day count, birthday, clock or button`, async ({ page }) => {
    await storeChoice(page, { ...chosenEarlier, slug, nameZh: name });
    await page.goto("/zh");

    await expect(page.getByRole("heading", { level: 1, name: `你的${name}` })).toBeVisible();
    await expect(hero(page)).toContainText(`出生${born}`);
    await expect(hero(page).getByText("生活状态")).toHaveCount(status ? 1 : 0);
    if (status) await expect(hero(page)).toContainText(status);
    await expect(hero(page)).not.toContainText(/今天|来到世上|下个生日|大概|住在|同一天生日/);

    await page.goto(`/zh/pandas/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    // The button reads "我的熊猫" for the panda already chosen, so match both labels.
    await expect(page.getByRole("button", { name: /我的熊猫/ })).toHaveCount(0);
  });
}

test("a choice stored under an old address moves to the current one", async ({ page }) => {
  await storeChoice(page, { ...chosenEarlier, slug: "meixiang", nameZh: "旧名字" });
  await page.goto("/zh");

  await expect(page.getByRole("heading", { level: 1, name: "今天的美香" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "我的熊猫：美香" })).toBeVisible();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).slug, MY_PANDA_KEY)).toBe("mei-xiang");
});

test("a choice that is no longer published is cleared, and the page says so", async ({ page }) => {
  await storeChoice(page, chosenEarlier);
  await page.goto("/zh");

  await expect(page.getByText("找不到旧朋友的资料了，再选一只吧")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "我的熊猫", exact: true })).toBeVisible();
});

test("a late answer about the old choice leaves a newer choice alone", async ({ page }) => {
  await storeChoice(page, chosenEarlier);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/my-panda/gone-panda?**", async (route) => {
    await held;
    await route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/zh");
  await page.getByRole("button", { name: "换一只" }).click();
  await page.getByRole("group", { name: "选一只熊猫" }).getByRole("button", { name: "喜伦" }).click();
  await page.getByRole("button", { name: "就是它" }).click();
  const answered = page.waitForResponse("**/api/my-panda/gone-panda?**");
  release();
  await answered;
  await page.waitForTimeout(300);

  await expect(page.getByRole("heading", { level: 1, name: "今天的喜伦" })).toBeVisible();
  await expect(page.getByText("找不到旧朋友的资料了")).toHaveCount(0);
});

test("a failed request keeps the choice", async ({ page }) => {
  await storeChoice(page, chosenEarlier);
  await page.route("**/api/my-panda/**", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/zh");

  await expect(page.getByRole("heading", { level: 1, name: "你的旧朋友" })).toBeVisible();
  await expect(page.getByRole("link", { name: "看看旧朋友" })).toHaveAttribute("href", "/zh/pandas/gone-panda");
  expect(await page.evaluate((key) => localStorage.getItem(key), MY_PANDA_KEY)).not.toBeNull();
});

test("choosing and changing with the keyboard keeps the focus on the page", async ({ page }) => {
  await openHome(page);
  await page.getByRole("button", { name: "就是它" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: /^今天的/ })).toBeFocused();
  await page.getByRole("button", { name: "换一只" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeFocused();
});

test("the next birthday is counted on this year's calendar", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-02-20T04:00:00Z"));
  await openHome(page);
  // 泰山 has the earlier date, 9 July, but is not known to be alive.
  await expect(page.getByText("下一个过生日的是")).toHaveText("下一个过生日的是美香，还有 152 天。");
});

test("a deceased panda's birthday is not celebrated, but answers a shared birthday", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-09-01T04:00:00Z"));
  await openHome(page);
  const section = page.locator("section", { has: page.getByRole("heading", { name: "哪只熊猫和你同一天生日？" }) });
  await expect(section).toContainText("下一个过生日的是喜伦，还有 2 天。");

  await section.getByRole("combobox", { name: "月" }).selectOption("9");
  await section.getByRole("combobox", { name: "日" }).selectOption("1");
  await expect(section).toContainText("你和团团（已离世）同一天生日。");
});

test("an unreadable stored choice leaves the page as a new visitor sees it", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, "{broken"), MY_PANDA_KEY);
  await openHome(page);
  await page.getByRole("button", { name: "就是它" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^今天的/ })).toBeVisible();
});

test("the birthday ring names the pandas born on a day, or the closest one", async ({ page }) => {
  await openHome(page);
  const section = page.locator("section", { has: page.getByRole("heading", { name: "哪只熊猫和你同一天生日？" }) });

  await section.getByRole("combobox", { name: "月" }).selectOption("9");
  await section.getByRole("combobox", { name: "日" }).selectOption("3");
  await expect(section).toContainText("你和喜伦同一天生日。");

  await section.getByRole("combobox", { name: "日" }).selectOption("5");
  await expect(section).toContainText("离你最近的是喜伦，只差 2 天。");
  await expect(section.getByRole("link", { name: "喜伦" })).toHaveAttribute("href", "/zh/pandas/xi-lun");
});

test("the face quiz reveals the answer and falls back to the game page", async ({ page }) => {
  await page.route("**/api/games/guess/question**", (route) => route.fulfill({
    json: {
      questionId: "00000000-0000-4000-8000-000000000901",
      imageUrl: "/brand/zhipanda-mark.svg",
      difficulty: "easy",
      options: [{ pandaId: "a", name: "美香" }, { pandaId: "b", name: "喜伦" }],
    },
  }));
  await page.route("**/api/games/guess/answer", (route) => route.fulfill({
    json: { correct: false, answer: { pandaId: "a", name: "美香", slug: "mei-xiang" }, recognitionTips: ["看眼斑的下角。"] },
  }));
  await page.goto("/zh");
  await page.getByRole("heading", { name: /你认得/ }).scrollIntoViewIfNeeded();
  await page.getByRole("group", { name: "选一个名字" }).getByRole("button", { name: "喜伦" }).click();
  await expect(page.getByRole("heading", { name: "这是美香" })).toBeVisible();
  await expect(page.getByText("看眼斑的下角。")).toBeVisible();
  // A face missed here is asked again in the face game.
  await expect.poll(() => page.evaluate(() => localStorage.getItem("zhipanda:faces:v1"))).toContain('"missed":[{"pandaId":"a"');

  await page.unrouteAll();
  await page.route("**/api/games/guess/question**", (route) => route.fulfill({ status: 503, json: {} }));
  await page.reload();
  await page.getByRole("heading", { name: /你认得/ }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("link", { name: "去认脸" })).toHaveAttribute("href", "/zh/games/guess");
});

test("a panda the face game has no photo of is not kept waiting for it", async ({ page }) => {
  let slug = "nobody-asks";
  await page.route("**/api/games/guess/question**", (route) => route.fulfill({
    json: { questionId: "q", imageUrl: "/brand/zhipanda-mark.svg", difficulty: "easy", options: [{ pandaId: slug, name: "福虎" }, { pandaId: "b", name: "喜伦" }] },
  }));
  await page.route("**/api/games/guess/answer", (route) => route.fulfill({ json: { correct: false, answer: { pandaId: slug, name: "福虎", slug }, recognitionTips: [] } }));
  await page.goto("/zh");
  await page.getByRole("heading", { name: /你认得/ }).scrollIntoViewIfNeeded();
  const wrong = page.getByRole("group", { name: "选一个名字" }).getByRole("button", { name: "喜伦" });
  await wrong.click();
  await expect(page.getByRole("heading", { name: "这是福虎" })).toBeVisible();
  slug = "mei-xiang";
  await page.getByRole("button", { name: "再认一只" }).click();
  await expect(page.getByRole("heading", { name: "你认得这张脸吗？" })).toBeVisible();
  await wrong.click();
  // The second one has been kept, so the first one would have been too.
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem("zhipanda:faces:v1") ?? "null")?.missed ?? []).map((missed: { pandaId: string }) => missed.pandaId))).toEqual(["mei-xiang"]);
});

test("the home search opens the panda list with the query", async ({ page }) => {
  await openHome(page);

  await page.getByRole("searchbox", { name: "搜索熊猫" }).fill("美香");
  await page.getByRole("searchbox", { name: "搜索熊猫" }).press("Enter");

  await expect(page).toHaveURL(/\/zh\/pandas\?q=%E7%BE%8E%E9%A6%99$/);
  await expect(page.getByTestId("index-found")).toContainText("找到 1 只");
});

test("the home core content works without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/zh");

  await expect(page.getByRole("heading", { level: 1, name: "哪只是你的熊猫？" })).toBeVisible();
  await expect(hero(page).getByRole("link", { name: /^看看/ })).toHaveAttribute("href", /^\/zh\/pandas\/.+/);
  await expect(page.getByRole("link", { name: "去认脸" })).toBeVisible();
  await context.close();
});
