import { expect, test, type Page } from "@playwright/test";

import { isDeployedFeatureEnabled } from "../fixtures/deployment-features";

const engagementEnabled = isDeployedFeatureEnabled("engagement");
const XI_LUN_ID = "00000000-0000-4000-8000-000000000101";
const MEI_XIANG_ID = "2939c16f-1938-5629-928c-b36b1d5cd6ed";

const VALID_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

async function assertNativeImagesOnlyInMain(page: Page) {
  const audit = await page.locator("main").first().evaluate((main) => {
    const imgs = Array.from(main.querySelectorAll("img")).map((img) => ({
      alt: img.getAttribute("alt"),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      visible: img.getBoundingClientRect().width > 0 && img.getBoundingClientRect().height > 0,
    }));
    const roleImgDivs = main.querySelectorAll('div[role="img"]').length;
    const inlineBgElements = Array.from(main.querySelectorAll<HTMLElement>("*")).filter(
      (element) => Boolean(element.style.backgroundImage),
    ).length;
    return { imgs, roleImgDivs, inlineBgElements };
  });

  expect(audit.roleImgDivs).toBe(0);
  expect(audit.inlineBgElements).toBe(0);
  expect(audit.imgs.length).toBeGreaterThan(0);
  for (const img of audit.imgs) {
    expect(img.visible).toBe(true);
    expect(img.alt?.trim().length ?? 0).toBeGreaterThan(0);
  }
}

test.describe("FramedPhoto forced-colors and fallback accessibility", () => {
  test.setTimeout(60_000);

  test("Guess Panda renders a native img with non-empty alt under forcedColors: active", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.route("**/mock-photos/valid.png", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(VALID_PNG_BASE64, "base64"),
      });
    });
    await page.route("**/api/games/guess/question*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          questionId: "question-1",
          difficulty: "easy",
          imageUrl: "/mock-photos/valid.png",
          imageAlt: "Giant panda sitting on grass holding bamboo",
          options: [
            { pandaId: XI_LUN_ID, name: "Xi Lun" },
            { pandaId: MEI_XIANG_ID, name: "Mei Xiang" },
          ],
        }),
      });
    });

    await page.goto("/en/games/guess", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Start guessing" }).click();

    const img = page.locator("main img").first();
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("alt", "Giant panda sitting on grass holding bamboo");
    await assertNativeImagesOnlyInMain(page);
  });

  test("Daily Panda renders a native img with non-empty alt under forcedColors: active", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });

    await page.goto("/en/games/daily");
    await page.getByPlaceholder("Type a panda's name").fill("Xi Lun");
    await page.getByRole("option", { name: /Xi Lun/ }).click();

    const img = page.locator("main img").first();
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("alt", "A published photo of this panda");
    await assertNativeImagesOnlyInMain(page);
  });

  test("Panda Book renders native img elements with non-empty alt under forcedColors: active", async ({ page }) => {
    test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
    await page.emulateMedia({ forcedColors: "active" });
    await page.route("**/api/identity/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ accountId: "11111111-1111-1111-1111-111111111111", aal: "aal1", capabilities: [] }),
      });
    });
    await page.route("**/api/engagement/panda-book", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          publishedCount: 3,
          knownCount: 1,
          items: [
            {
              pandaId: XI_LUN_ID,
              firstGame: "daily_panda",
              firstMetAt: "2026-10-22T02:00:00.000Z",
              lastMetAt: "2026-10-22T02:00:00.000Z",
              timesMet: 1,
            },
          ],
        }),
      });
    });

    await page.goto("/en/me/panda-book");
    const img = page.locator("main img").first();
    await expect(img).toBeVisible();
    await assertNativeImagesOnlyInMain(page);
  });

  test("Guess Panda shows localized error fallback on broken image and clears it on next question", async ({ page }) => {
    let questionCount = 0;

    await page.route("**/mock-photos/broken.png", async (route) => {
      await route.fulfill({ status: 404, body: "Not found" });
    });
    await page.route("**/mock-photos/recovered.png", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(VALID_PNG_BASE64, "base64"),
      });
    });
    await page.route("**/api/games/guess/question*", async (route) => {
      questionCount += 1;
      if (questionCount === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            questionId: "question-broken",
            difficulty: "easy",
            imageUrl: "/mock-photos/broken.png",
            imageAlt: "",
            options: [
              { pandaId: XI_LUN_ID, name: "Xi Lun" },
              { pandaId: MEI_XIANG_ID, name: "Mei Xiang" },
            ],
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            questionId: "question-recovered",
            difficulty: "medium",
            imageUrl: "/mock-photos/recovered.png",
            imageAlt: "Giant panda resting on a wooden platform",
            options: [
              { pandaId: XI_LUN_ID, name: "Xi Lun" },
              { pandaId: MEI_XIANG_ID, name: "Mei Xiang" },
            ],
          }),
        });
      }
    });
    await page.route("**/api/games/guess/answer", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          correct: true,
          answer: { pandaId: XI_LUN_ID, slug: "xi-lun", name: "Xi Lun" },
          recognitionTips: ["Look at the eye patch shape."],
        }),
      });
    });

    await page.goto("/en/games/guess", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Start guessing" }).click();

    const fallback = page.locator("main [role='status']", { hasText: "Image could not be loaded" });
    await expect(fallback).toBeVisible();
    await expect(page.locator("main img")).toHaveCount(0);

    await page.getByRole("button", { name: "Xi Lun" }).click();
    await page.getByRole("button", { name: "Next panda" }).click();

    await expect(fallback).toHaveCount(0);
    const recoveredImg = page.locator("main img").first();
    await expect(recoveredImg).toBeVisible();
    await expect(recoveredImg).toHaveAttribute("alt", "Giant panda resting on a wooden platform");
  });
});
