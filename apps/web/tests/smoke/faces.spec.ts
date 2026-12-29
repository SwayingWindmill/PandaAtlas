import { expect, test, type Page } from "@playwright/test";

const MEMORY_KEY = "zhipanda:faces:v1";
const DAY = 86_400_000;
const today = Date.UTC(2026, 11, 29);

const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const next = (page: Page) => page.getByRole("button", { name: /^(下一题|看看这一轮)$/ });
const memory = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), MEMORY_KEY);

/** The photos that do not ship with the site are not there in a test. */
async function servePhotos(page: Page) {
  const photo = await (await page.request.get("/heroes/ri-ri.webp")).body();
  await page.route("**/media/pandas/photos/*.webp", (route) => route.fulfill({ contentType: "image/webp", body: photo }));
}

async function idOf(page: Page, slug: string): Promise<string> {
  const response = await page.request.get(`/api/panda-faces?ids=${slug}&locale=en`);
  return ((await response.json()) as { faces: Array<{ id: string }> }).faces[0]!.id;
}

/** Whoever is due is asked about first. With one panda known the round starts with a photo and names to choose from. */
async function askAboutMeiXiang(page: Page): Promise<string> {
  const id = await idOf(page, "mei-xiang");
  await page.clock.setFixedTime(new Date(today + DAY / 6));
  await page.addInitScript(([key, value]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!); }, [MEMORY_KEY, JSON.stringify({ known: [], missed: [{ pandaId: id, due: today - DAY }], seen: [] })]);
  await page.goto("/zh/games/guess");
  await page.getByRole("link", { name: "来五题" }).click();
  await expect(heading(page, "它是谁？")).toBeFocused();
  return id;
}

test("a round is played to its end, and the wall keeps who was found", async ({ page }) => {
  await servePhotos(page);
  await page.goto("/zh/games/guess");
  await expect(heading(page, /^认识 0 只，一共 \d+ 只$/)).toBeVisible();
  await page.getByRole("link", { name: "来五题" }).click();
  await expect(page).toHaveURL(/\/zh\/games\/guess#play$/);

  const end = page.getByRole("list", { name: "这一轮的熊猫" });
  await expect(page.getByRole("img", { name: /^第 1 题，一共 \d 题$/ })).toBeVisible();
  let asked = 0;
  let atOnce = 0;
  while (!(await end.isVisible())) {
    let tries = 0;
    while (!(await next(page).isVisible())) {
      await page.getByRole("group", { name: "选一个" }).locator("button:not([aria-disabled='true'])").first().click();
      tries += 1;
    }
    asked += 1;
    if (tries === 1) atOnce += 1;
    await next(page).click();
    await expect(next(page)).toHaveCount(0);
  }
  await expect(end.getByRole("listitem")).toHaveCount(asked);
  await expect(end.getByText("认错过")).toHaveCount(asked - atOnce);
  expect((await memory(page)).known).toHaveLength(atOnce);

  await page.getByRole("button", { name: "再来五题" }).click();
  await expect(page.getByRole("img", { name: /^第 1 题/ })).toBeVisible();
  await page.getByRole("link", { name: "不玩了" }).click();
  await expect(heading(page, new RegExp(`^认识 ${atOnce} 只，一共`))).toBeFocused();
  await expect(page.getByRole("link", { name: /，认识了$/ })).toHaveCount(atOnce);
  await page.goBack();
  await expect(page.getByRole("img", { name: /^第 1 题/ })).toBeVisible();
});

test("a wrong name can not be chosen again, and the panda comes back in two days", async ({ page }) => {
  const id = await askAboutMeiXiang(page);
  const names = page.getByRole("group", { name: "选一个" });
  const other = names.getByRole("button").filter({ hasNotText: "美香" }).first();
  const wrong = await other.textContent();
  await other.click();
  await expect(page.getByText(`不是${wrong}，再看看`)).toBeVisible();
  await expect(names.getByRole("button", { name: wrong!, exact: true })).toHaveAttribute("aria-disabled", "true");
  expect((await memory(page)).seen).toEqual([]);

  await names.getByRole("button", { name: "美香" }).click();
  await expect(heading(page, "是美香")).toBeFocused();
  await expect(page.getByRole("link", { name: /美香的故事$/ })).toHaveAttribute("href", "/zh/pandas/mei-xiang");
  expect(await memory(page)).toEqual({ known: [], missed: [{ pandaId: id, due: today + 2 * DAY }], seen: ["mei-xiang"] });
});

test("a panda found at once is known, from this side", async ({ page }) => {
  const id = await askAboutMeiXiang(page);
  await page.getByRole("group", { name: "选一个" }).getByRole("button", { name: "美香" }).click();
  await expect(heading(page, /^认对了 ?，是美香$/)).toBeFocused();
  expect(await memory(page)).toEqual({ known: [id], missed: [], seen: ["mei-xiang"] });

  await page.getByRole("link", { name: /^认出 1 \/ \d+ 个角度$/ }).click();
  await expect(page).toHaveURL(/#mei-xiang$/);
  await expect(heading(page, "美香")).toBeFocused();
  await expect(page.getByText("认出来的一个角度")).toHaveCount(1);
  await expect(page.getByText("还没认到的角度").first()).toBeAttached();

  // Who is known is found again on the next visit.
  await page.goto("/zh/games/guess");
  await page.getByRole("link", { name: "美香，认识了" }).click();
  await expect(heading(page, "美香")).toBeFocused();
});

test("there is a picture to send to a friend", async ({ page }) => {
  await askAboutMeiXiang(page);
  await page.getByRole("group", { name: "选一个" }).getByRole("button", { name: "美香" }).click();
  await page.getByRole("button", { name: "发给朋友猜" }).click();
  const dialog = page.getByRole("dialog", { name: "发给朋友猜" });
  await expect(dialog.getByRole("img", { name: "要发的图，上面只有一只眼圈" })).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: "保存图片" }).click();
  expect((await download).suggestedFilename()).toBe("zhipanda.png");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "发给朋友猜" })).toBeFocused();
});

test("a photo that does not load makes room for another question", async ({ page }) => {
  await page.route("**/heroes/mei-xiang.webp", (route) => route.abort());
  await servePhotos(page);
  await askAboutMeiXiang(page);
  await expect(page.getByText("有张照片没读出来。")).toBeVisible();
  await page.getByRole("button", { name: "换一题" }).click();
  await expect(page.getByRole("img", { name: /^第 2 题/ })).toBeVisible();
  await expect(page.getByText("有张照片没读出来。")).toHaveCount(0);
  expect((await memory(page)).known).toEqual([]);
});

test("every kind of question says when one of its photos did not load", async ({ page }) => {
  await page.route(/\/(media\/pandas\/photos|heroes)\/[^/]+\.webp$/, (route) => route.abort());
  await page.goto("/zh/games/guess");
  await page.getByRole("link", { name: "来五题" }).click();
  // The two rounds together have every kind there are pandas for.
  for (let round = 0; round < 2; round += 1) {
    await expect(page.getByRole("img", { name: /^第 1 题/ })).toBeVisible({ timeout: 10_000 });
    const steps = Number((await page.getByRole("img", { name: /^第 1 题/ }).getAttribute("aria-label"))!.match(/共 (\d)/)![1]);
    for (let step = 1; step <= steps; step += 1) {
      await expect(page.getByRole("img", { name: new RegExp(`^第 ${step} 题`) })).toBeVisible();
      await page.getByRole("button", { name: "换一题" }).click();
    }
    await expect(heading(page, "照片没读出来")).toBeFocused();
    await page.getByRole("button", { name: "再来五题" }).click();
  }
});

test("a round goes on after a look at a panda's other sides, a skip link and a double click", async ({ page }) => {
  await servePhotos(page);
  await askAboutMeiXiang(page);
  await page.getByRole("link", { name: "跳到主要内容" }).focus();
  await page.keyboard.press("Enter");
  await expect(heading(page, "它是谁？")).toBeVisible();

  await page.getByRole("group", { name: "选一个" }).getByRole("button", { name: "美香" }).click();
  await page.getByRole("link", { name: /个角度$/ }).click();
  await expect(heading(page, "美香")).toBeVisible();
  await page.getByRole("link", { name: "接着认" }).click();
  await expect(page.getByRole("img", { name: /^第 2 题/ })).toBeVisible();

  // Who leaves for the wall starts anew, whichever way they come back.
  while (!(await next(page).isVisible())) await page.getByRole("group", { name: "选一个" }).locator("button:not([aria-disabled='true'])").first().click();
  await page.getByRole("link", { name: /个角度$/ }).click();
  await page.getByRole("link", { name: "回墙上" }).click();
  await page.getByRole("link", { name: "美香，认识了" }).click();
  await page.getByRole("link", { name: "接着认" }).click();
  await expect(page.getByRole("img", { name: /^第 1 题/ })).toBeVisible();
  await page.getByRole("link", { name: "不玩了" }).click();
  await page.getByRole("link", { name: "美香，认识了" }).click();
  await page.getByRole("link", { name: "接着认" }).click();
  await expect(page.getByRole("img", { name: /^第 1 题/ })).toBeVisible();
  while (!(await next(page).isVisible())) await page.getByRole("group", { name: "选一个" }).locator("button:not([aria-disabled='true'])").first().click();
  const { missed } = await memory(page);
  await next(page).dblclick();
  await expect(page.getByRole("img", { name: /^第 2 题/ })).toBeVisible();
  await expect(page.getByText(/再看看$/)).toHaveCount(0);
  await expect(next(page)).toHaveCount(0);
  expect((await memory(page)).missed).toEqual(missed);
});

test("what an older visit left behind still counts", async ({ page }) => {
  const id = await idOf(page, "ri-ri");
  await page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [
    MEMORY_KEY,
    JSON.stringify({ known: [id], missed: [{ question: { questionId: "gone", imageUrl: "/x.png", options: [] }, locale: "zh", due: 0 }] }),
  ]);
  await page.goto("/zh/games/guess");
  await expect(heading(page, /^认识 1 只，/)).toBeVisible();
  await expect(page.getByRole("link", { name: "力力，认识了" })).toHaveAttribute("href", "#ri-ri");
});
