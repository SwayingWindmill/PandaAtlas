import { expect, test, type Page } from "@playwright/test";

const XI_LUN_ID = "00000000-0000-4000-8000-000000000101";
const MEI_XIANG_ID = "2939c16f-1938-5629-928c-b36b1d5cd6ed";

/** Asks about Xi Lun again and again, with one photo after the other. */
async function serveQuiz(page: Page, photos: readonly string[]) {
  let asked = 0;
  await page.route("**/api/games/guess/question*", (route) => route.fulfill({
    json: {
      questionId: `question-${asked}`,
      difficulty: "easy",
      imageUrl: photos[asked++ % photos.length],
      options: [{ pandaId: XI_LUN_ID, name: "Xi Lun" }, { pandaId: MEI_XIANG_ID, name: "Mei Xiang" }],
    },
  }));
  await page.route("**/api/games/guess/answer", (route) => route.fulfill({
    json: { correct: true, answer: { pandaId: XI_LUN_ID, slug: "xi-lun", name: "Xi Lun" }, recognitionTips: ["Look at the eye patch shape."] },
  }));
}

async function openQuiz(page: Page) {
  await page.goto("/en");
  await page.getByRole("heading", { name: /How many panda faces|Do you know this face/ }).scrollIntoViewIfNeeded();
  const quiz = page.getByRole("region", { name: "Do you know this face?" });
  await expect(quiz).toBeVisible();
  return quiz;
}

test.describe("FramedPhoto forced-colors and fallback accessibility", () => {
  test.setTimeout(60_000);

  test("the home quiz shows a real image with a text for it in forced colours", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await serveQuiz(page, ["/brand/zhipanda-mark.svg"]);
    const quiz = await openQuiz(page);
    await expect(quiz.getByRole("img", { name: "The panda to name" })).toBeVisible();
    expect(await quiz.locator("[style*='background-image'], div[role='img']").count()).toBe(0);
  });

  test("the home quiz says when a photo did not load, and forgets it with the next one", async ({ page }) => {
    await page.route("**/mock-photos/broken.png", (route) => route.fulfill({ status: 404, body: "Not found" }));
    await serveQuiz(page, ["/mock-photos/broken.png", "/brand/zhipanda-mark.svg"]);
    const quiz = await openQuiz(page);
    await expect(quiz.getByRole("status")).toHaveText("The photo did not load");

    await quiz.getByRole("button", { name: "Xi Lun" }).click();
    await page.getByRole("button", { name: "Another face" }).click();
    await expect(page.getByRole("region", { name: "Do you know this face?" }).getByRole("img", { name: "The panda to name" })).toBeVisible();
    await expect(page.getByText("The photo did not load")).toHaveCount(0);
  });
});
