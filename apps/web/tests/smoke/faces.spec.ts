import { expect, test, type Page } from "@playwright/test";

import { isDeployedFeatureEnabled } from "../fixtures/deployment-features";

const engagementEnabled = isDeployedFeatureEnabled("engagement");
const MEMORY_KEY = "zhipanda:faces:v1";
const names = ["美香", "喜伦", "力力", "泰山"];
const slugs = ["mei-xiang", "xi-lun", "ri-ri", "tai-shan"];
const options = names.map((name, index) => ({ pandaId: slugs[index]!, name }));

const question = (id: number) => ({
  questionId: `q-${id}`,
  imageUrl: `/brand/zhipanda-mark.svg?${id}`,
  difficulty: "easy",
  options,
});

/** Serves q-1, q-2, … in turn. The right answer to q-n is the n-th name. */
async function serveFaces(page: Page) {
  const asked: string[] = [];
  let drawn = 0;
  await page.route("**/api/games/guess/question?**", (route) => {
    asked.push(new URL(route.request().url()).searchParams.get("difficulty") ?? "");
    drawn += 1;
    return route.fulfill({ json: question(drawn) });
  });
  await page.route("**/api/games/guess/answer", (route) => {
    const { questionId, selectedPandaId } = route.request().postDataJSON() as { questionId: string; selectedPandaId: string };
    const right = (Number(questionId.slice(2)) - 1) % names.length;
    return route.fulfill({
      json: { correct: selectedPandaId === slugs[right], answer: { pandaId: slugs[right], name: names[right], slug: slugs[right] }, recognitionTips: ["看眼斑的下角。"] },
    });
  });
  return asked;
}

const choose = (page: Page, name: string) => page.getByRole("group", { name: "选一个名字" }).getByRole("button", { name }).click();
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

async function playRound(page: Page, answers: string[]) {
  for (const [index, name] of answers.entries()) {
    await expect(heading(page, "这是谁？")).toBeVisible();
    await choose(page, name);
    await page.getByRole("button", { name: index === answers.length - 1 ? "看看结果" : "下一张" }).click();
  }
}

test("a round of five gets harder and ends with the pandas you know", async ({ page }) => {
  const asked = await serveFaces(page);
  await page.goto("/zh/games/guess");

  await choose(page, "美香");
  await expect(heading(page, "认对了，是美香")).toBeFocused();
  await expect(page.getByText("看眼斑的下角。")).toBeVisible();
  await expect(page.getByRole("link", { name: "看看美香" })).toHaveAttribute("href", "/zh/pandas/mei-xiang");
  // A second click on another name changes nothing.
  await page.getByRole("button", { name: "喜伦" }).click({ force: true });
  await expect(heading(page, "认对了，是美香")).toBeVisible();
  await page.getByRole("button", { name: "下一张" }).click();

  await expect(page.getByText("第 2 张，一共 5 张")).toBeVisible();
  await choose(page, "美香");
  await expect(heading(page, "它是喜伦")).toBeFocused();
  await expect(page.getByText("你选的是美香。明天再认一次。")).toBeVisible();
  await page.getByRole("button", { name: "下一张" }).click();
  await playRound(page, ["力力", "泰山", "美香"]);

  expect(asked).toEqual(["easy", "easy", "easy", "medium", "hard"]);
  await expect(heading(page, "3 只熊猫，你认得出了")).toBeFocused();
  await expect(page.getByRole("list", { name: "这一轮的脸" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByText("喜伦明天会再来，看你记住没有。")).toBeVisible();

  await page.getByRole("button", { name: "再来五张" }).click();
  await expect(page.getByText("第 1 张，一共 5 张")).toBeVisible();
  await expect(heading(page, "这是谁？")).toBeFocused();
});

test("a missed face is asked again the next day", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T04:00:00Z"));
  await serveFaces(page);
  await page.goto("/zh/games/guess");
  await choose(page, "泰山");
  await expect(heading(page, "它是美香")).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-26T04:00:00Z"));
  await page.reload();
  await expect(page.getByText("上次没认出来的脸，再认一次")).toBeVisible();
  await choose(page, "美香");
  await expect(heading(page, "认对了，是美香")).toBeVisible();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), MEMORY_KEY)).toEqual({ known: ["mei-xiang"], missed: [] });
});

test("a withdrawn question is dropped and another face takes its place", async ({ page }) => {
  await serveFaces(page);
  await page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [
    MEMORY_KEY,
    JSON.stringify({ known: [], missed: [{ question: { ...question(0), questionId: "gone" }, locale: "zh", due: 0 }] }),
  ]);
  await page.route("**/api/games/guess/answer", (route) =>
    (route.request().postDataJSON() as { questionId: string }).questionId === "gone" ? route.fulfill({ status: 404, json: {} }) : route.fallback());
  await page.goto("/zh/games/guess");
  await expect(page.getByText("上次没认出来的脸，再认一次")).toBeVisible();
  await choose(page, "美香");
  await expect(page.getByText("第 1 张，一共 5 张")).toBeVisible();
  await expect(page.getByRole("group", { name: "选一个名字" })).toBeVisible();
  await expect(page.getByText("没成功，再选一次")).toHaveCount(0);
  await choose(page, "美香");
  await expect(heading(page, "认对了，是美香")).toBeVisible();
});

test("without a connection the page says so and tries again", async ({ page }) => {
  await page.route("**/api/games/guess/question?**", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/zh/games/guess");
  await expect(heading(page, "现在拿不到照片")).toBeVisible();
  await page.unrouteAll();
  await serveFaces(page);
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.getByRole("group", { name: "选一个名字" })).toBeVisible();
});

test("saving a round goes by way of the sign-in page and finishes on return", async ({ page }) => {
  test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
  await serveFaces(page);
  let signedIn = false;
  let refused = 0;
  const saved: string[] = [];
  await page.route("**/api/engagement/game-attempts", (route) => {
    if (!signedIn) {
      refused += 1;
      return route.fulfill({ status: 401, json: { code: "auth.required" } });
    }
    const attempt = route.request().postDataJSON() as { questionId: string };
    // One question has been withdrawn since; the others are still saved.
    if (attempt.questionId === "q-2") return route.fulfill({ status: 404, json: {} });
    saved.push(attempt.questionId);
    return route.fulfill({ status: 201, json: {} });
  });
  await page.goto("/zh/games/guess");
  await playRound(page, ["美香", "喜伦", "力力", "泰山", "美香"]);
  await expect(page.getByText("五张全对。")).toBeVisible();
  const save = page.getByRole("button", { name: "存到我的熊猫" });
  // The sign-in page is slow to open, and the visitor presses the button again.
  await page.route("**/auth/login?**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  // Playwright waits for the sign-in page before it acts again, so the page itself presses the button.
  await save.evaluate((button) => {
    let saving = false;
    new MutationObserver((_, observer) => {
      if (button.textContent === "正在存…") saving = true;
      else if (saving) {
        observer.disconnect();
        (button as HTMLButtonElement).click();
      }
    }).observe(button, { childList: true, characterData: true, subtree: true });
  });
  await save.click();
  await expect(page).toHaveURL(/\/auth\/login\?next=%2Fzh%2Fgames%2Fguess$/);
  expect(refused).toBe(2);
  expect(saved).toEqual([]);

  signedIn = true;
  await page.goto("/zh/games/guess");
  await expect(page.getByText("刚才认的脸已经存到“我的熊猫”。")).toBeVisible();
  expect(saved).toEqual(["q-1", "q-3", "q-4", "q-5"]);
  await page.reload();
  await expect(page.getByRole("group", { name: "选一个名字" })).toBeVisible();
  expect(saved).toHaveLength(4);
});

test("trying a failed save again sends only what is missing", async ({ page }) => {
  test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
  // Without session storage the page still has to know what it has sent.
  await page.addInitScript(() => Object.defineProperty(window, "sessionStorage", { get: () => { throw new Error("blocked"); } }));
  await serveFaces(page);
  const sent: string[] = [];
  let broken = true;
  await page.route("**/api/engagement/game-attempts", (route) => {
    const { questionId } = route.request().postDataJSON() as { questionId: string };
    if (questionId === "q-3" && broken) return route.fulfill({ status: 503, json: {} });
    sent.push(questionId);
    return route.fulfill({ status: 201, json: {} });
  });
  await page.goto("/zh/games/guess");
  await playRound(page, ["喜伦", "美香", "美香", "美香", "喜伦"]);
  await expect(heading(page, "还没有认得的脸")).toBeVisible();
  const save = page.getByRole("button", { name: "存到我的熊猫" });
  await save.click();
  await expect(page.getByText("没存上，再试一次")).toBeVisible();
  broken = false;
  await save.click();
  await expect(page.getByText("存好了")).toBeVisible();
  expect(sent).toEqual(["q-1", "q-2", "q-3", "q-4", "q-5"]);
});
