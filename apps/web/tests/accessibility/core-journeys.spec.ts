import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { isDeployedFeatureEnabled } from "../fixtures/deployment-features";

const engagementEnabled = isDeployedFeatureEnabled("engagement");

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const AXE_ROUTE_SCAN_TIMEOUT_MS = 60_000;
async function scanForWcagViolations(page: Page, testInfo: TestInfo, attachmentName: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  await testInfo.attach(attachmentName, {
    body: Buffer.from(JSON.stringify(results, null, 2)),
    contentType: "application/json",
  });
  testInfo.annotations.push({
    type: "axe-incomplete",
    description: `${attachmentName}: ${results.incomplete.length}`,
  });

  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

const coreJourneys = [
  { name: "Chinese Home", path: "/zh" },
  { name: "English Home", path: "/en" },
  { name: "Chinese My Pandas", path: "/zh/me" },
  { name: "English My Pandas", path: "/en/me" },
  { name: "Chinese Atlas discovery", path: "/zh/pandas?status=alive&sort=name" },
  { name: "English Atlas discovery", path: "/en/pandas?status=alive&sort=name" },
  { name: "Chinese trusted profile", path: "/zh/pandas/mei-xiang" },
  { name: "English trusted profile", path: "/en/pandas/mei-xiang" },
  { name: "Chinese panda map", path: "/zh/map" },
  { name: "English panda map", path: "/en/map" },
  { name: "Chinese Daily Panda game", path: "/zh/games/daily" },
  { name: "English Daily Panda game", path: "/en/games/daily" },
  { name: "Chinese Guess Panda game", path: "/zh/games/guess" },
  { name: "English Guess Panda game", path: "/en/games/guess" },
  { name: "Chinese place entity", path: "/zh/places/wolong-shenshuping-base" },
  { name: "English place entity", path: "/en/places/wolong-shenshuping-base" },
  { name: "Chinese institution page", path: "/zh/institutions/smithsonian-national-zoo" },
  { name: "English institution page", path: "/en/institutions/smithsonian-national-zoo" },
  {
    name: "Chinese structured lineage relationship content",
    path: "/zh/families?view=lineage&focus=mei-xiang",
  },
  {
    name: "English structured lineage relationship content",
    path: "/en/families?view=lineage&focus=bao-li&descendants=1",
  },
  {
    name: "Chinese Panda Moments with derived anniversaries",
    path: "/zh/moments?year=2026&anniversaries=1&panda=xi-lun",
  },
  {
    name: "English Panda Moments empty state",
    path: "/en/moments?year=1800&panda=mei-xiang",
  },
  {
    name: "Chinese Smithsonian Family Story",
    path: "/zh/families/smithsonian-generations",
  },
  {
    name: "English Ueno twins Family Story",
    path: "/en/families/ueno-twins",
  },
  { name: "Chinese terms", path: "/zh/terms" },
  { name: "English terms", path: "/en/terms" },
  { name: "Chinese privacy", path: "/zh/privacy" },
  { name: "English privacy", path: "/en/privacy" },
  { name: "Chinese about", path: "/zh/about" },
  { name: "English about", path: "/en/about" },
  { name: "Chinese learn", path: "/zh/learn" },
  { name: "English learn", path: "/en/learn" },
  { name: "Chinese learn article", path: "/zh/learn/articles/black-eye-patches" },
  { name: "English learn term", path: "/en/learn/terms/eye-patch" },
  { name: "Chinese app download", path: "/zh/app" },
  { name: "Chinese archive search", path: "/zh/search" },
  { name: "English archive search", path: "/en/search" },
  { name: "Chinese Daily Panda game", path: "/zh/games/daily" },
  { name: "English Daily Panda game", path: "/en/games/daily" },
];

for (const journey of coreJourneys) {
  test(`${journey.name} has no automated WCAG A/AA violations`, async ({ page }, testInfo) => {
    testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
    await page.goto(journey.path);
    await expect(page.locator("main").first()).toBeVisible();

    await scanForWcagViolations(page, testInfo, "axe-desktop-initial");
  });

  test(`${journey.name} remains accessible at a mobile viewport`, async ({ page }, testInfo) => {
    testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(journey.path);
    await expect(page.locator("main").first()).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await scanForWcagViolations(page, testInfo, "axe-mobile-initial");
  });
}

test("bilingual profile content declares its language", async ({ page }) => {
  for (const { path, language } of [
    { path: "/zh/pandas/mei-xiang", language: "zh-CN" },
    { path: "/en/pandas/mei-xiang", language: "en" },
  ]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(page.getByTestId("trusted-panda-profile")).toHaveAttribute("lang", language);
  }
});

test("desktop locale switching syncs html lang, portaled search dialog, and shell language attributes", async ({ page }, testInfo) => {
  testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/zh");
  await page.waitForLoadState("networkidle");

  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  expect(await page.evaluate(() => document.documentElement.matches('html[lang="zh-CN"]'))).toBe(true);
  await page.evaluate(() => {
    (window as Window & { __paClientNav?: boolean }).__paClientNav = true;
  });

  const zhBanner = page.getByRole("banner");
  const zhFooter = page.getByRole("contentinfo");
  const toEnglishLink = zhBanner.getByRole("link", { name: "English", exact: true });
  await expect(toEnglishLink).toHaveAttribute("hreflang", "en");
  await expect(toEnglishLink).toHaveAttribute("lang", "en");

  const zhHeaderHome = zhBanner.getByRole("link", { name: "吱熊猫首页", exact: true });
  await expect(zhHeaderHome).toHaveAttribute("aria-label", "吱熊猫首页");
  await expect(zhHeaderHome.locator('strong[lang="zh-CN"]')).toHaveText("吱熊猫");

  const zhFooterHome = zhFooter.getByRole("link", { name: "吱熊猫首页", exact: true });
  await expect(zhFooterHome).toHaveAttribute("aria-label", "吱熊猫首页");
  await expect(zhFooterHome.locator('strong[lang="zh-CN"]')).toHaveText("吱熊猫");

  await toEnglishLink.click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await page.evaluate(() => document.documentElement.matches('html[lang="zh-CN"]'))).toBe(false);
  expect(await page.evaluate(() => (window as Window & { __paClientNav?: boolean }).__paClientNav)).toBe(true);

  const toChineseLink = page.getByRole("banner").getByRole("link", { name: "中文", exact: true });
  await expect(toChineseLink).toHaveAttribute("hreflang", "zh-CN");
  await expect(toChineseLink).toHaveAttribute("lang", "zh-CN");

  const enHeaderHome = page.getByRole("banner").getByRole("link", { name: "吱熊猫 ZhiPanda home", exact: true });
  await expect(enHeaderHome).toHaveAttribute("aria-label", "吱熊猫 ZhiPanda home");
  await expect(enHeaderHome.locator('strong[lang="zh-CN"]')).toHaveText("吱熊猫");

  const enFooterHome = page.getByRole("contentinfo").getByRole("link", { name: "吱熊猫 ZhiPanda home", exact: true });
  await expect(enFooterHome).toHaveAttribute("aria-label", "吱熊猫 ZhiPanda home");
  await expect(enFooterHome.locator('strong[lang="zh-CN"]')).toHaveText("吱熊猫");

  await page.getByRole("banner").getByRole("button", { name: "Search" }).click();
  const enSearchDialog = page.getByRole("dialog");
  await expect(enSearchDialog).toBeVisible();
  expect(await enSearchDialog.evaluate((el) => el.closest("[lang]")?.getAttribute("lang"))).toBe("en");
  await page.keyboard.press("Escape");
  await expect(enSearchDialog).toHaveCount(0);

  await toChineseLink.click();
  await expect(page).toHaveURL(/\/zh$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  expect(await page.evaluate(() => document.documentElement.matches('html[lang="zh-CN"]'))).toBe(true);
  expect(await page.evaluate(() => (window as Window & { __paClientNav?: boolean }).__paClientNav)).toBe(true);

  await page.getByRole("banner").getByRole("button", { name: "搜索" }).click();
  const zhSearchDialog = page.getByRole("dialog");
  await expect(zhSearchDialog).toBeVisible();
  expect(await zhSearchDialog.evaluate((el) => el.closest("[lang]")?.getAttribute("lang"))).toBe("zh-CN");
  await page.keyboard.press("Escape");
  await expect(zhSearchDialog).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.goBack();
  await expect(page).toHaveURL(/\/zh$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  expect(await page.evaluate(() => document.documentElement.matches('html[lang="zh-CN"]'))).toBe(true);
});

test("mobile locale switching syncs html lang, portaled sheet, and switcher attributes", async ({ page }, testInfo) => {
  testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/zh");
  await page.waitForLoadState("networkidle");

  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  expect(await page.evaluate(() => document.documentElement.matches('html[lang="zh-CN"]'))).toBe(true);
  await page.evaluate(() => {
    (window as Window & { __paClientNav?: boolean }).__paClientNav = true;
  });

  await page.getByRole("button", { name: "打开导航" }).click();
  const zhSheet = page.getByRole("dialog");
  await expect(zhSheet).toBeVisible();
  expect(await zhSheet.evaluate((el) => el.closest("[lang]")?.getAttribute("lang"))).toBe("zh-CN");

  const toEnglishMobile = zhSheet.getByRole("link", { name: "English", exact: true });
  await expect(toEnglishMobile).toHaveAttribute("hreflang", "en");
  await expect(toEnglishMobile).toHaveAttribute("lang", "en");

  await toEnglishMobile.click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await page.evaluate(() => document.documentElement.matches('html[lang="zh-CN"]'))).toBe(false);
  expect(await page.evaluate(() => (window as Window & { __paClientNav?: boolean }).__paClientNav)).toBe(true);

  await page.getByRole("button", { name: "Open navigation" }).click();
  const enSheet = page.getByRole("dialog");
  await expect(enSheet).toBeVisible();
  expect(await enSheet.evaluate((el) => el.closest("[lang]")?.getAttribute("lang"))).toBe("en");

  const toChineseMobile = enSheet.getByRole("link", { name: "中文", exact: true });
  await expect(toChineseMobile).toHaveAttribute("hreflang", "zh-CN");
  await expect(toChineseMobile).toHaveAttribute("lang", "zh-CN");

  await toChineseMobile.click();
  await expect(page).toHaveURL(/\/zh$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  expect(await page.evaluate(() => document.documentElement.matches('html[lang="zh-CN"]'))).toBe(true);
  expect(await page.evaluate(() => (window as Window & { __paClientNav?: boolean }).__paClientNav)).toBe(true);

  await page.getByRole("button", { name: "打开导航" }).click();
  const reopenedZhSheet = page.getByRole("dialog");
  await expect(reopenedZhSheet).toBeVisible();
  expect(await reopenedZhSheet.evaluate((el) => el.closest("[lang]")?.getAttribute("lang"))).toBe("zh-CN");
});

for (const { locale, path, buttonName, pressedButtonName } of [
  { locale: "zh", path: "/zh/pandas/mei-xiang", buttonName: /^收藏/, pressedButtonName: /^已收藏：/ },
  { locale: "en", path: "/en/pandas/mei-xiang", buttonName: /^Favorite /, pressedButtonName: /^Favorited: / },
]) {
  test(`${locale} profile Favorite is keyboard operable and remains accessible`, async ({ page }, testInfo) => {
    test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
    await page.route("**/api/identity/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ accountId: "11111111-1111-1111-1111-111111111111", aal: "aal1", capabilities: [] }),
      });
    });
    await page.route("**/api/engagement/favorites", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: '{"items":[]}' });
    });
    await page.route("**/api/engagement/favorites/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ pandaId: "stable-panda-mei-xiang", favoritedAt: "2026-07-29T00:00:00Z" }),
      });
    });
    await page.goto(path);
    const follow = page.getByRole("button", { name: buttonName });
    await expect(follow).toBeEnabled();
    await follow.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: pressedButtonName })).toHaveAttribute("aria-pressed", "true");
    await scanForWcagViolations(page, testInfo, `axe-keyboard-follow-${locale}`);
  });
}

test("bilingual profiles tolerate a simulated 200-percent text-only resize", async ({ page }) => {
  for (const path of ["/zh/pandas/mei-xiang", "/en/pandas/mei-xiang"]) {
    await page.goto(path);
    await page.locator("body").evaluate((body) => {
      const elements = [body, ...body.querySelectorAll<HTMLElement>("*")];
      const originalFontSizes = elements.map((element) => Number.parseFloat(getComputedStyle(element).fontSize));

      elements.forEach((element, index) => {
        const originalFontSize = originalFontSizes[index];
        if (Number.isFinite(originalFontSize) && originalFontSize > 0) {
          (element as HTMLElement).style.fontSize = `${originalFontSize * 2}px`;
        }
      });
    });

    const overflowing = await page.locator("*").evaluateAll((elements) => elements
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: element instanceof HTMLElement ? element.className : "",
          text: element.textContent?.trim().slice(0, 80) ?? "",
          left: Math.round(rect.left),
          right: Math.round(rect.right),
        };
      })
      .filter((item) => item.left < -1 || item.right > innerWidth + 1));
    expect(overflowing).toEqual([]);
    await expect(page.getByTestId("footprint-text-view")).toBeVisible();
  }
});

test("bilingual Home tolerates a simulated 200-percent text-only resize", async ({ page }) => {
  for (const path of ["/zh", "/en"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.locator("body").evaluate((body) => {
      const elements = [body, ...body.querySelectorAll<HTMLElement>("*")];
      const originalFontSizes = elements.map((element) => Number.parseFloat(getComputedStyle(element).fontSize));

      elements.forEach((element, index) => {
        const originalFontSize = originalFontSizes[index];
        if (Number.isFinite(originalFontSize) && originalFontSize > 0) {
          (element as HTMLElement).style.fontSize = `${originalFontSize * 2}px`;
        }
      });
    });

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    // Scrollers clip horizontally by design; their off-screen children do not overflow the page.
    const overflowing = await page.locator("*").evaluateAll((elements) => elements
      .filter((element) => {
        for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
          if (["auto", "scroll"].includes(getComputedStyle(parent).overflowX)) return false;
        }
        return true;
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: element instanceof HTMLElement ? element.className : "",
          text: element.textContent?.trim().slice(0, 80) ?? "",
          left: Math.round(rect.left),
          right: Math.round(rect.right),
        };
      })
      .filter((item) => item.left < -1 || item.right > innerWidth + 1));
    expect(overflowing).toEqual([]);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("panda map marker buttons open a place popover with Space/Enter and manage focus", async ({ page }, testInfo) => {
  testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/map");
  await page.waitForLoadState("networkidle");

  const map = page.getByTestId("panda-world-map");
  const dot = map.getByRole("button", { name: /^Zoo Atlanta, Smithsonian's National Zoo/ });
  await expect(dot).toHaveAttribute("aria-expanded", "false");

  // Activate with Space
  await dot.focus();
  await page.keyboard.press("Space");
  const card = page.getByRole("dialog");
  await expect(card).toBeVisible();
  await expect(dot).toHaveAttribute("aria-expanded", "true");
  await expect(dot).toHaveAttribute("data-selected", "true");

  // Non-color selected cue (outline) is applied to the dot mark
  const selectedOutlineStyle = await dot.locator("span").evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(selectedOutlineStyle).not.toBe("none");

  // Focus moves inside the popover dialog
  const activeInsideDialog = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    return Boolean(dialog && document.activeElement && dialog.contains(document.activeElement));
  });
  expect(activeInsideDialog).toBe(true);

  await expect(card.getByRole("link", { name: /Smithsonian's National Zoo/ })).toHaveAttribute("href", "/en/institutions/smithsonian-national-zoo");
  await expect(card.getByRole("link", { name: /Zoo Atlanta/ })).toHaveAttribute("href", "/en/places/zoo-atlanta");
  await scanForWcagViolations(page, testInfo, "axe-mobile-panda-map-card");

  // Escape closes popover and returns focus to triggering marker button
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(dot).toHaveAttribute("aria-expanded", "false");
  await expect(dot).toBeFocused();

  // Activate with Enter and close via Close button, verifying focus return
  await page.keyboard.press("Enter");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toHaveCount(0);
  await expect(dot).toBeFocused();
});

test("Daily Panda retains input focus while pending, announces updates, and focuses result heading", async ({ page }, testInfo) => {
  await page.goto("/en/games/daily");
  await expect(page.getByText("Sex: female")).toBeVisible();

  const politeRegion = page.locator('[data-slot="live-announcer-polite"][role="status"][aria-live="polite"][aria-atomic="true"]');
  const assertiveRegion = page.locator('[data-slot="live-announcer-assertive"][role="alert"][aria-live="assertive"]');
  await expect(politeRegion).toHaveCount(1);
  await expect(assertiveRegion).toHaveCount(1);

  // Delay the first guess so we can assert focus retention during pending state
  let firstGuessPending = true;
  await page.route("**/api/games/daily-panda/guesses", async (route) => {
    if (firstGuessPending) {
      firstGuessPending = false;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    await route.continue();
  });

  const input = page.getByPlaceholder("Type a panda's name");
  await input.click();
  await input.fill("Mei Xiang");
  await page.keyboard.press("Enter");

  // Input stays focused (not blurred to body) while pending
  await expect(input).toHaveAttribute("aria-disabled", "true");
  await expect(input).toHaveAttribute("readonly", "");
  await expect(input).toBeFocused();

  // Wait for wrong guess result and live announcement
  await expect(page.getByText("Born in 2016", { exact: true })).toBeVisible();
  await expect(politeRegion).toContainText("5 guesses left");
  await expect(politeRegion).toContainText("Born in 2016");
  await expect(page.locator("li .sr-only", { hasText: /^Incorrect$/ })).toHaveCount(1);

  // Submit correct guess and verify result heading receives focus
  await input.fill("Xi Lun");
  await page.keyboard.press("Enter");
  const resultHeading = page.getByRole("heading", { level: 3, name: /Solved in 2 guesses!/ });
  await expect(resultHeading).toBeVisible();
  await expect(resultHeading).toBeFocused();
  await expect(politeRegion).toContainText("Solved in 2 guesses!");
  await expect(page.locator("li .sr-only", { hasText: /^Correct$/ })).toHaveCount(1);
  await scanForWcagViolations(page, testInfo, "axe-daily-panda-finished");
});

test("Guess Panda preserves focus across Start, Answer, and Next transitions and announces outcomes", async ({ page }, testInfo) => {
  const XI_LUN_ID = "00000000-0000-4000-8000-000000000101";
  const MEI_XIANG_ID = "2939c16f-1938-5629-928c-b36b1d5cd6ed";
  let questionCount = 0;

  await page.route("**/api/games/guess/question*", async (route) => {
    questionCount += 1;
    await new Promise((resolve) => setTimeout(resolve, 120));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        questionId: `q-${questionCount}`,
        difficulty: "medium",
        imageUrl: "/media/pandas/photos/xi-lun.png",
        imageAlt: "Published panda photo to identify",
        options: [
          { pandaId: MEI_XIANG_ID, name: "Mei Xiang" },
          { pandaId: XI_LUN_ID, name: "Xi Lun" },
        ],
      }),
    });
  });

  await page.route("**/api/games/guess/answer", async (route) => {
    const body = route.request().postDataJSON() as { selectedPandaId: string };
    await new Promise((resolve) => setTimeout(resolve, 120));
    const correct = body.selectedPandaId === XI_LUN_ID;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        correct,
        answer: { pandaId: XI_LUN_ID, slug: "xi-lun", name: "Xi Lun" },
        recognitionTips: ["Look at the upturned eye patches."],
      }),
    });
  });

  await page.goto("/en/games/guess");
  await page.waitForLoadState("networkidle");

  const politeRegion = page.locator('[data-slot="live-announcer-polite"][role="status"][aria-live="polite"][aria-atomic="true"]');
  await expect(politeRegion).toHaveCount(1);

  // Start round: focus must not drop to body while loading, then moves to question heading
  const startButton = page.getByRole("button", { name: "Start guessing" });
  await startButton.focus();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");

  const questionHeading = page.getByRole("heading", { level: 2, name: "Can you recognize this panda from a photo?" });
  await expect(questionHeading).toBeVisible();
  await expect(questionHeading).toBeFocused();

  // Answer wrong: focus must not drop to body while pending, then moves to outcome heading
  const wrongChoice = page.getByRole("button", { name: "Mei Xiang" });
  await wrongChoice.focus();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");

  const outcomeHeading = page.getByRole("heading", { level: 3, name: /Not this time — this is Xi Lun\./ });
  await expect(outcomeHeading).toBeVisible();
  await expect(outcomeHeading).toBeFocused();
  await expect(politeRegion).toContainText("Not this time — this is Xi Lun.");
  await expect(page.locator("button .sr-only", { hasText: /^Correct$/ })).toHaveCount(1);
  await expect(page.locator("button .sr-only", { hasText: /^Incorrect$/ })).toHaveCount(1);
  await scanForWcagViolations(page, testInfo, "axe-guess-panda-answered");

  // Next panda: focus must not drop to body while loading, then returns to question heading
  const nextButton = page.getByRole("button", { name: "Next panda" });
  await nextButton.focus();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");
  await expect(outcomeHeading).toHaveCount(0);
  await expect(questionHeading).toBeFocused();
});

test("learn article term tooltip is hoverable, dismissible with Escape, and re-openable", async ({ page }) => {
  await page.goto("/zh/learn/articles/black-eye-patches");
  await page.waitForLoadState("networkidle");

  const termLink = page.locator("article a[aria-describedby]").first();
  await expect(termLink).toBeVisible();
  const tooltipId = await termLink.getAttribute("aria-describedby");
  expect(tooltipId).toBeTruthy();
  const termCard = page.locator(`#${tooltipId}`);

  await expect(termCard).toBeHidden();

  // Hover the term link and move the pointer across the 8px gap onto the tooltip card.
  await termLink.hover();
  await expect(termCard).toBeVisible();

  const linkBox = await termLink.boundingBox();
  const cardBox = await termCard.boundingBox();
  expect(linkBox).not.toBeNull();
  expect(cardBox).not.toBeNull();

  await page.mouse.move(
    linkBox!.x + linkBox!.width / 2,
    linkBox!.y + linkBox!.height / 2,
  );
  // Step slowly across the gap between the link and card to verify the CSS hover bridge.
  await page.mouse.move(
    cardBox!.x + Math.min(24, cardBox!.width / 2),
    cardBox!.y + Math.min(20, cardBox!.height / 2),
    { steps: 10 },
  );
  await expect(termCard).toBeVisible();

  // Move back onto the link itself and press Escape without keyboard focus.
  await page.mouse.move(
    linkBox!.x + linkBox!.width / 2,
    linkBox!.y + linkBox!.height / 2,
  );
  await expect(termCard).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(termCard).toBeHidden();
  await expect(termLink).toHaveAttribute("data-dismissed", "true");

  // Move away and re-hover to confirm the tooltip opens again.
  await page.mouse.move(0, 0);
  await expect(termLink).not.toHaveAttribute("data-dismissed", "true");
  await termLink.hover();
  await expect(termCard).toBeVisible();

  // Move pointer away and verify keyboard focus-visible + Escape dismissal keeps focus on the link.
  await page.mouse.move(0, 0);
  await expect(termCard).toBeHidden();

  await page.keyboard.press("Tab");
  await termLink.focus();
  await expect(termLink).toBeFocused();
  await expect(termCard).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(termCard).toBeHidden();
  await expect(termLink).toBeFocused();
  await expect(termLink).toHaveAttribute("data-dismissed", "true");

  // Blur and re-focus to confirm the tooltip opens again.
  await page.keyboard.press("Tab");
  await expect(termLink).not.toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(termLink).toBeFocused();
  await expect(termCard).toBeVisible();

  await termLink.hover();
  await page.keyboard.press("Escape");
  await expect(termCard).toBeHidden();
  await page.mouse.move(0, 0);
  await expect(termCard).toBeHidden();
});

for (const { locale, path, triggerName, filterGroupName, allLabel, pandaLabel, query } of [
  {
    locale: "zh",
    path: "/zh",
    triggerName: "搜索",
    filterGroupName: "搜索类型筛选",
    allLabel: "全部",
    pandaLabel: "熊猫",
    query: "美香",
  },
  {
    locale: "en",
    path: "/en",
    triggerName: "Search",
    filterGroupName: "Search result filters",
    allLabel: "All",
    pandaLabel: "Pandas",
    query: "Mei",
  },
]) {
  test(`${locale} global search dialog exposes valid dialog, toolbar, status, and combobox semantics`, async ({ page }, testInfo) => {
    testInfo.setTimeout(90_000);
    for (const viewport of [
      { label: "desktop", width: 1280, height: 800 },
      { label: "mobile", width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.getByRole("banner").locator("h2")).toHaveCount(0);

      await page.getByRole("banner").getByRole("button", { name: triggerName, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('[data-slot="command"]')).toHaveCount(1);
      await expect(dialog.getByRole("heading", { level: 2 })).toHaveCount(1);

      const toolbar = dialog.getByRole("group", { name: filterGroupName });
      await expect(toolbar).toBeVisible();
      await expect(dialog.locator('[role="listbox"] [data-slot="command-toolbar"]')).toHaveCount(0);
      await expect(toolbar.getByRole("button", { name: allLabel, exact: true })).toHaveAttribute("aria-pressed", "true");
      await toolbar.getByRole("button", { name: pandaLabel, exact: true }).click();
      await expect(toolbar.getByRole("button", { name: pandaLabel, exact: true })).toHaveAttribute("aria-pressed", "true");
      await toolbar.getByRole("button", { name: allLabel, exact: true }).click();

      const status = dialog.locator('[data-slot="command-status"]');
      await expect(status).toHaveAttribute("role", "status");
      await expect(status).toHaveAttribute("aria-live", "polite");
      await expect(dialog.locator('[role="listbox"] [data-slot="command-status"]')).toHaveCount(0);

      const combobox = dialog.getByRole("combobox");
      const listId = await combobox.getAttribute("aria-controls");
      expect(listId).toBeTruthy();
      await expect(dialog.locator(`[id="${listId}"]`)).toHaveCount(1);

      await scanForWcagViolations(page, testInfo, `axe-global-search-${locale}-${viewport.label}-open`);

      await combobox.fill(query);
      await expect(combobox).toHaveAttribute("aria-expanded", "true");
      await scanForWcagViolations(page, testInfo, `axe-global-search-${locale}-${viewport.label}-results`);

      await combobox.fill("nonexistent-panda-xyz");
      await expect(status).toContainText("nonexistent-panda-xyz");
      await scanForWcagViolations(page, testInfo, `axe-global-search-${locale}-${viewport.label}-empty`);

      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    }
  });
}

for (const { locale, path, query, expectedOption } of [
  { locale: "zh", path: "/zh/search", query: "亚特兰大", expectedOption: /亚特兰大动物园/ },
  { locale: "en", path: "/en/search", query: "mei", expectedOption: /Mei Xiang/ },
]) {
  test(`${locale} search workspace combobox keeps aria-controls and aria-expanded synchronized`, async ({ page }, testInfo) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const combobox = page.getByRole("combobox");
    await expect(combobox).toBeVisible();
    await expect(combobox).toHaveAttribute("aria-expanded", "false");
    await expect(combobox).not.toHaveAttribute("aria-activedescendant");

    const listId = await combobox.getAttribute("aria-controls");
    expect(listId).toBeTruthy();
    const listbox = page.locator(`[id="${listId}"]`);
    await expect(listbox).toHaveCount(1);
    await expect(listbox).toBeHidden();

    await combobox.fill(query);
    await expect(page.getByRole("option", { name: expectedOption }).first()).toBeVisible();
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    await expect(listbox).toBeVisible();

    await combobox.press("ArrowDown");
    await expect(combobox).toBeFocused();
    const activeDescendant = await combobox.getAttribute("aria-activedescendant");
    if (activeDescendant) {
      await expect(page.locator(`[id="${activeDescendant}"]`)).toHaveCount(1);
    }

    await scanForWcagViolations(page, testInfo, `axe-search-workspace-${locale}-results`);
  });
}

for (const { locale, path, query, expectedOption } of [
  { locale: "zh", path: "/zh/games/daily", query: "美香", expectedOption: /美香/ },
  { locale: "en", path: "/en/games/daily", query: "Mei Xiang", expectedOption: /Mei Xiang/ },
]) {
  test(`${locale} daily panda combobox toggles aria-expanded and submits a guess via keyboard`, async ({ page }, testInfo) => {
    await page.goto(path);
    const combobox = page.getByRole("combobox");
    await expect(combobox).toBeVisible();
    await expect(combobox).toHaveAttribute("aria-expanded", "false");
    await expect(combobox).not.toHaveAttribute("aria-activedescendant");

    const listId = await combobox.getAttribute("aria-controls");
    expect(listId).toBeTruthy();
    const listbox = page.locator(`[id="${listId}"]`);
    await expect(listbox).toHaveCount(1);
    await expect(listbox).toBeHidden();

    await combobox.fill(query);
    await expect(page.getByRole("option", { name: expectedOption }).first()).toBeVisible();
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    await expect(listbox).toBeVisible();
    await scanForWcagViolations(page, testInfo, `axe-daily-panda-${locale}-expanded`);

    await combobox.press("Enter");
    await expect(combobox).toHaveAttribute("aria-expanded", "false");
    await expect(listbox).toBeHidden();
    await scanForWcagViolations(page, testInfo, `axe-daily-panda-${locale}-after-guess`);
  });
}

for (const { locale, path, searchTrigger, searchClose, menuTrigger, menuClose } of [
  {
    locale: "zh",
    path: "/zh",
    searchTrigger: "搜索",
    searchClose: "关闭搜索",
    menuTrigger: "打开导航",
    menuClose: "关闭导航",
  },
  {
    locale: "en",
    path: "/en",
    searchTrigger: "Search",
    searchClose: "Close search",
    menuTrigger: "Open navigation",
    menuClose: "Close navigation",
  },
]) {
  test(`${locale} global search dialog exposes a single 44px localized close button`, async ({ page }, testInfo) => {
    testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.locator("header").getByRole("button", { name: searchTrigger }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-slot="dialog-close"]')).toHaveCount(0);

    const closeButton = dialog.getByRole("button", { name: searchClose });
    await expect(closeButton).toHaveCount(1);
    await expect(closeButton).toBeVisible();
    await expect(closeButton.locator("svg")).toHaveAttribute("aria-hidden", "true");

    const box = await closeButton.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);

    const targetSizeScan = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
    expect(targetSizeScan.violations, JSON.stringify(targetSizeScan.violations, null, 2)).toEqual([]);

    await closeButton.click();
    await expect(dialog).toHaveCount(0);
  });

  test(`${locale} mobile navigation drawer exposes a 44px localized close button`, async ({ page }, testInfo) => {
    testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.locator("header").getByRole("button", { name: menuTrigger }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const closeButton = dialog.getByRole("button", { name: menuClose });
    await expect(closeButton).toHaveCount(1);
    await expect(closeButton).toBeVisible();
    await expect(closeButton.locator("svg")).toHaveAttribute("aria-hidden", "true");

    const [dialogBox, closeBox] = await Promise.all([dialog.boundingBox(), closeButton.boundingBox()]);
    expect(dialogBox).not.toBeNull();
    expect(closeBox).not.toBeNull();
    expect(closeBox!.width).toBeGreaterThanOrEqual(44);
    expect(closeBox!.height).toBeGreaterThanOrEqual(44);
    expect(closeBox!.x).toBeGreaterThanOrEqual(dialogBox!.x + 4);
    expect(closeBox!.y).toBeGreaterThanOrEqual(dialogBox!.y + 4);
    expect(closeBox!.x + closeBox!.width).toBeLessThanOrEqual(dialogBox!.x + dialogBox!.width - 4);

    await scanForWcagViolations(page, testInfo, `axe-mobile-nav-drawer-${locale}`);

    await closeButton.click();
    await expect(dialog).toHaveCount(0);
  });
}

test("reduced-motion removes nonessential animation from core journeys", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const path of [
    "/zh",
    "/en",
    "/zh/pandas?status=alive&sort=name",
    "/en/pandas?status=alive&sort=name",
    "/zh/pandas/mei-xiang",
    "/en/pandas/mei-xiang",
    "/zh/map",
    "/en/map",
    "/zh/families?view=lineage&focus=mei-xiang",
    "/en/families?view=lineage&focus=bao-li&descendants=1",
  ]) {
    await page.goto(path);
    const movingElements = await page.locator("*").evaluateAll((elements) =>
      elements
        .filter((element) => {
          const root = element.getRootNode();
          return !(root instanceof ShadowRoot && root.host.tagName.toLowerCase() === "nextjs-portal");
        })
        .map((element) => {
          const style = getComputedStyle(element);
          return {
            selector: `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${element.classList.length ? `.${Array.from(element.classList).join(".")}` : ""}`,
            animationName: style.animationName,
            animationDuration: style.animationDuration,
            animationIterationCount: style.animationIterationCount,
            transitionProperty: style.transitionProperty,
            transitionDuration: style.transitionDuration,
          };
        })
        .filter(({ animationName, animationDuration, animationIterationCount, transitionProperty, transitionDuration }) => {
          const animationDurations = animationDuration
            .split(",")
            .map((value) => Number.parseFloat(value) || 0);
          const transitionDurations = transitionDuration
            .split(",")
            .map((value) => Number.parseFloat(value) || 0);
          const hasAnimation = animationName !== "none"
            && (Math.max(...animationDurations) > 0.01 || animationIterationCount === "infinite");
          const hasTransition = transitionProperty !== "none"
            && Math.max(...transitionDurations) > 0.01;
          return hasAnimation || hasTransition;
        }),
    );

    expect(movingElements, `${path} retains motion under prefers-reduced-motion`).toEqual([]);
  }
});

test("inline content links keep a resting underline while navigation and action links do not", async ({ page }) => {
  await page.goto("/zh/learn/articles/black-eye-patches");
  await expect(page.locator("main").first()).toBeVisible();

  const readDecoration = (locator: ReturnType<Page["locator"]>) => locator.first().evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      line: style.textDecorationLine,
      thickness: style.textDecorationThickness,
      offset: style.textUnderlineOffset,
      skipInk: style.textDecorationSkipInk,
    };
  });

  const refMark = page.locator("sup a");
  const refTitle = page.locator("#references + ol a");
  const termLink = page.locator("p a[aria-describedby]");
  const learnBreadcrumb = page.locator("article nav a");

  expect(await readDecoration(refMark)).toEqual({
    line: "underline",
    thickness: "1px",
    offset: "3px",
    skipInk: "auto",
  });
  expect(await readDecoration(refTitle)).toEqual({
    line: "underline",
    thickness: "1px",
    offset: "3px",
    skipInk: "auto",
  });
  expect(await readDecoration(termLink)).toEqual({
    line: "underline",
    thickness: "1.5px",
    offset: "3px",
    skipInk: "auto",
  });
  expect((await readDecoration(learnBreadcrumb)).line).toBe("none");

  await refTitle.first().hover();
  expect((await readDecoration(refTitle)).thickness).toBe("1.5px");

  await page.goto("/en/institutions/smithsonian-national-zoo");
  await expect(page.locator("main").first()).toBeVisible();

  const sourceLink = page.locator("main a.pa-inline-link");
  const institutionBreadcrumb = page.locator("main nav a");
  const heroAction = page.locator("main header a");

  expect(await readDecoration(sourceLink)).toEqual({
    line: "underline",
    thickness: "1px",
    offset: "3px",
    skipInk: "auto",
  });
  expect((await readDecoration(institutionBreadcrumb)).line).toBe("none");
  expect((await readDecoration(heroAction)).line).toBe("none");
});

const STRUCTURAL_AXE_RULES = ["region", "page-has-heading-one", "heading-order", "html-has-lang"];

async function scanStructuralRules(page: Page) {
  const structural = await new AxeBuilder({ page }).withRules(STRUCTURAL_AXE_RULES).analyze();
  expect(structural.violations, JSON.stringify(structural.violations, null, 2)).toEqual([]);
}

async function scanStructuralAndWcag(page: Page, testInfo: TestInfo, attachmentName: string) {
  await scanForWcagViolations(page, testInfo, attachmentName);
  await scanStructuralRules(page);
}

test("/auth/login exposes one main#main-content landmark and matching language attributes", async ({ page }, testInfo) => {
  testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
  for (const { path, language } of [
    { path: "/auth/login", language: "zh-CN" },
    { path: "/auth/login?next=/en/me", language: "en" },
  ]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    const mains = page.locator("main");
    await expect(mains).toHaveCount(1);
    await expect(mains.first()).toHaveAttribute("id", "main-content");
    await expect(mains.first()).toHaveAttribute("lang", language);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await scanStructuralAndWcag(page, testInfo, `axe-login-${language}`);
  }
});

for (const fanRoute of [
  { path: "/zh/me/memories", heading: "足迹与见过" },
  { path: "/zh/me/panda-book", heading: "熊猫图鉴" },
  { path: "/zh/me/game-history", heading: "已保存的猜熊猫记录" },
  { path: "/zh/me/collections", heading: "收藏与合集" },
]) {
  test(`${fanRoute.path} renders a persistent h1 in loading, signed-out, error, and ready states`, async ({ page }, testInfo) => {
    test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
    testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);

    // 1. Loading state: hold session request open so loading status renders.
    let releaseSession!: () => void;
    const sessionGate = new Promise<void>((resolve) => {
      releaseSession = resolve;
    });
    await page.route("**/api/identity/session", async (route) => {
      await sessionGate;
      await route.fulfill({ status: 401, contentType: "application/json", body: '{"detail":"Authentication required"}' });
    });

    await page.goto(fanRoute.path);
    await expect(page.getByRole("heading", { level: 1, name: fanRoute.heading })).toBeVisible();
    await expect(page.locator('main [role="status"]')).toBeVisible();
    await scanStructuralRules(page);

    // 2. Signed-out state: release 401 session response.
    releaseSession();
    await expect(page.getByRole("heading", { level: 1, name: fanRoute.heading })).toBeVisible();
    await expect(page.locator("main a", { hasText: "登录" })).toBeVisible();
    await scanStructuralAndWcag(page, testInfo, `axe-fan-signed-out-${fanRoute.path.replaceAll("/", "-")}`);

    // 3. Error state: return 500 for session check.
    await page.unroute("**/api/identity/session");
    await page.route("**/api/identity/session", async (route) => {
      await route.fulfill({ status: 500, contentType: "application/json", body: '{"detail":"Server error"}' });
    });
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: fanRoute.heading })).toBeVisible();
    await expect(page.locator('main [role="alert"]')).toBeVisible();
    await scanStructuralAndWcag(page, testInfo, `axe-fan-error-${fanRoute.path.replaceAll("/", "-")}`);

    // 4. Ready state: mock authenticated session and empty fan payloads.
    await page.unroute("**/api/identity/session");
    await page.route("**/api/identity/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ accountId: "11111111-1111-1111-1111-111111111111", aal: "aal1", capabilities: [] }),
      });
    });
    await page.route("**/api/engagement/**", async (route) => {
      const url = route.request().url();
      const body = url.includes("panda-book")
        ? JSON.stringify({ knownCount: 0, publishedCount: 10, items: [] })
        : JSON.stringify({ items: [] });
      await route.fulfill({ status: 200, contentType: "application/json", body });
    });
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: fanRoute.heading })).toBeVisible();
    await scanStructuralAndWcag(page, testInfo, `axe-fan-ready-${fanRoute.path.replaceAll("/", "-")}`);
  });
}

test("FooterMinimal uses named nav landmarks without h3 headings and avoids heading skips on /search and /app", async ({ page }, testInfo) => {
  testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
  for (const path of ["/zh/search", "/zh/app"]) {
    await page.goto(path);
    const footer = page.locator("footer").last();
    await expect(footer.locator("h3")).toHaveCount(0);
    await expect(footer.getByRole("navigation", { name: "浏览" })).toBeVisible();
    await expect(footer.getByRole("navigation", { name: "我的" })).toBeVisible();
    if (path === "/zh/app") {
      await scanStructuralAndWcag(page, testInfo, "axe-footer-structure-zh-app");
    } else {
      await scanStructuralRules(page);
    }
  }
});

test("single-facility institution page renders h1 -> h2 -> h3 without skipping to h4", async ({ page }, testInfo) => {
  testInfo.setTimeout(AXE_ROUTE_SCAN_TIMEOUT_MS);
  await page.goto("/zh/institutions/smithsonian-national-zoo");
  const guide = page.getByTestId("institution-visit-guide");
  await expect(guide.locator("h4")).toHaveCount(0);
  await expect(guide.locator("h3").first()).toBeVisible();
  await scanStructuralAndWcag(page, testInfo, "axe-institution-heading-order");
});

async function waitForScrollToSettle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let lastY = window.scrollY;
        let stableFrames = 0;
        let frames = 0;
        const step = () => {
          frames += 1;
          if (Math.abs(window.scrollY - lastY) < 0.5) {
            stableFrames += 1;
            if (stableFrames >= 2 || frames >= 30) {
              resolve();
              return;
            }
          } else {
            lastY = window.scrollY;
            stableFrames = 0;
          }
          if (frames >= 30) {
            resolve();
            return;
          }
          window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
      }),
  );
}

async function detectObscuredFocusedElement(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body || active === document.documentElement) {
      return null;
    }

    const activeRect = active.getBoundingClientRect();
    if (activeRect.width <= 0 || activeRect.height <= 0) {
      return null;
    }

    const chromeElements = Array.from(document.querySelectorAll<HTMLElement>("[data-sticky-chrome]"));
    for (const chrome of chromeElements) {
      if (chrome === active || chrome.contains(active)) continue;
      const style = getComputedStyle(chrome);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.position !== "sticky" && style.position !== "fixed") continue;

      const chromeRect = chrome.getBoundingClientRect();
      if (chromeRect.width <= 0 || chromeRect.height <= 0) continue;

      const overlapLeft = Math.max(activeRect.left, chromeRect.left);
      const overlapRight = Math.min(activeRect.right, chromeRect.right);
      const overlapTop = Math.max(activeRect.top, chromeRect.top);
      const overlapBottom = Math.min(activeRect.bottom, chromeRect.bottom);
      const overlapX = overlapRight - overlapLeft;
      const overlapY = overlapBottom - overlapTop;
      if (overlapX > 1 && overlapY > 1) {
        const sampleX = overlapLeft + overlapX / 2;
        const sampleY = overlapTop + overlapY / 2;
        const stack = document.elementsFromPoint(sampleX, sampleY);
        const chromeIndex = stack.findIndex((element) => element === chrome || chrome.contains(element));
        const activeIndex = stack.findIndex((element) => element === active || active.contains(element));
        if (chromeIndex === -1 || (activeIndex !== -1 && activeIndex < chromeIndex)) {
          continue;
        }
        return {
          tag: active.tagName.toLowerCase(),
          text: active.textContent?.trim().slice(0, 60) ?? "",
          activeTop: Math.round(activeRect.top),
          activeBottom: Math.round(activeRect.bottom),
          chromeEdge: chrome.getAttribute("data-sticky-chrome"),
          chromeTop: Math.round(chromeRect.top),
          chromeBottom: Math.round(chromeRect.bottom),
        };
      }
    }

    return null;
  });
}

async function applySimulated200PercentTextResize(page: Page) {
  await page.locator("body").evaluate((body) => {
    const elements = [body, ...body.querySelectorAll<HTMLElement>("*")];
    const originalFontSizes = elements.map((element) => Number.parseFloat(getComputedStyle(element).fontSize));

    elements.forEach((element, index) => {
      const originalFontSize = originalFontSizes[index];
      if (Number.isFinite(originalFontSize) && originalFontSize > 0) {
        element.style.fontSize = `${originalFontSize * 2}px`;
      }
    });
  });

  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
      }),
  );
}

const focusObscurationRoutes = ["/zh", "/zh/pandas/mei-xiang", "/zh/map", "/zh/pandas"];
const focusObscurationScenarios = [
  { name: "desktop 1280x800", width: 1280, height: 800, textZoom200: false },
  { name: "mobile 390x844", width: 390, height: 844, textZoom200: false },
  { name: "simulated 200-percent text resize", width: 1280, height: 800, textZoom200: true },
];

for (const scenario of focusObscurationScenarios) {
  test(`keyboard Tab and Shift+Tab focus stays unobscured (${scenario.name})`, async ({ page }, testInfo) => {
    testInfo.setTimeout(120_000);
    await page.setViewportSize({ width: scenario.width, height: scenario.height });

    for (const path of focusObscurationRoutes) {
      await page.goto(path);
      await expect(page.locator("main").first()).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--pa-scroll-padding-top").trim()))
        .not.toBe("");

      if (scenario.textZoom200) {
        await applySimulated200PercentTextResize(page);
      }

      const obscured: Array<Record<string, unknown>> = [];

      // Forward Tab sweep from the top of the page.
      for (let step = 0; step < 15; step += 1) {
        await page.keyboard.press("Tab");
        await waitForScrollToSettle(page);
        const hit = await detectObscuredFocusedElement(page);
        if (hit) obscured.push({ scenario: scenario.name, path, direction: "Tab", step, ...hit });
      }

      // Focus the last focusable link in the footer, then Shift+Tab upward through page content.
      const footerLinks = page.locator("footer a[href]");
      const footerLinkCount = await footerLinks.count();
      if (footerLinkCount > 0) {
        await footerLinks.nth(footerLinkCount - 1).focus();
        await waitForScrollToSettle(page);
      }

      for (let step = 0; step < 20; step += 1) {
        await page.keyboard.press("Shift+Tab");
        await waitForScrollToSettle(page);
        const hit = await detectObscuredFocusedElement(page);
        if (hit) obscured.push({ scenario: scenario.name, path, direction: "Shift+Tab", step, ...hit });
      }

      expect(obscured, `${path} (${scenario.name}) had obscured focused elements`).toEqual([]);
    }
  });
}

test("ScrollPaddingSync updates for stacked sticky chrome, route transitions, and bottom bar removal", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/zh");
  await expect(page.locator("main").first()).toBeVisible();

  const headerHeight = await page.locator('header[data-sticky-chrome="top"]').evaluate(
    (element) => Math.ceil(element.getBoundingClientRect().height),
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--pa-scroll-padding-top").trim()))
    .toBe(`${headerHeight + 16}px`);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--pa-scroll-padding-bottom").trim()))
    .toBe("16px");

  // Client-side App Router navigation to /zh/pandas where .filters stacks below Navbar1.
  await page.locator('header[data-sticky-chrome="top"] a[href="/zh/pandas"]').first().click();
  await expect(page).toHaveURL(/\/zh\/pandas/);
  await expect(page.locator('fieldset[data-sticky-chrome="top"]')).toBeVisible();

  const stackedTopHeight = await page.evaluate(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-sticky-chrome="top"]'));
    return elements.reduce((sum, element) => sum + Math.ceil(element.getBoundingClientRect().height), 0);
  });
  expect(stackedTopHeight).toBeGreaterThan(headerHeight);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--pa-scroll-padding-top").trim()))
    .toBe(`${stackedTopHeight + 16}px`);

  // Navigating back to /zh cleanly disconnects the route-specific .filters observer.
  await page.locator('header[data-sticky-chrome="top"] a[href="/zh"]').first().click();
  await expect(page).toHaveURL(/\/zh$/);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--pa-scroll-padding-top").trim()))
    .toBe(`${headerHeight + 16}px`);

  // Dynamic bottom chrome mount/unmount updates and resets --pa-scroll-padding-bottom.
  await page.goto("/zh/pandas/mei-xiang");
  await expect(page.locator("main").first()).toBeVisible();
  await page.evaluate(() => {
    const bar = document.createElement("aside");
    bar.id = "test-dynamic-bottom-chrome";
    bar.setAttribute("data-sticky-chrome", "bottom");
    bar.style.position = "fixed";
    bar.style.insetInline = "0";
    bar.style.bottom = "0";
    bar.style.height = "64px";
    document.body.appendChild(bar);
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--pa-scroll-padding-bottom").trim()))
    .toBe("80px");

  await page.evaluate(() => {
    document.getElementById("test-dynamic-bottom-chrome")?.remove();
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--pa-scroll-padding-bottom").trim()))
    .toBe("16px");
});

test("SSR document applies fallback scroll-padding without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  try {
    await page.goto("/zh");
    const padding = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        top: Number.parseFloat(style.scrollPaddingTop),
        bottom: Number.parseFloat(style.scrollPaddingBottom),
      };
    });
    expect(padding.top).toBeGreaterThanOrEqual(80);
    expect(padding.bottom).toBeGreaterThanOrEqual(16);
  } finally {
    await context.close();
  }
});
