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

for (const { locale, path, buttonName, pressedButtonName } of [
  { locale: "zh", path: "/zh/pandas/mei-xiang", buttonName: /^收藏/, pressedButtonName: /^取消收藏/ },
  { locale: "en", path: "/en/pandas/mei-xiang", buttonName: /^Favorite /, pressedButtonName: /^Remove .* from favorites$/ },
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

test("panda map dots open a place card from the keyboard", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/map");
  await page.waitForLoadState("networkidle");
  const dot = page.getByTestId("panda-world-map").getByRole("link", { name: /^Zoo Atlanta, Smithsonian's National Zoo/ });
  await dot.focus();
  await page.keyboard.press("Enter");
  const card = page.getByRole("dialog");
  await expect(card.getByRole("link", { name: /Smithsonian's National Zoo/ })).toHaveAttribute("href", "/en/institutions/smithsonian-national-zoo");
  await expect(card.getByRole("link", { name: /Zoo Atlanta/ })).toHaveAttribute("href", "/en/places/zoo-atlanta");
  await scanForWcagViolations(page, testInfo, "axe-mobile-panda-map-card");
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
});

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

const focusObscurationRoutes = ["/zh", "/zh/pandas/mei-xiang", "/zh/map", "/zh/pandas"] as const;
const focusObscurationViewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
] as const;

type ObscuredFocusFinding = {
  direction: "forward" | "backward";
  step: number;
  selector: string;
  reason: string;
  coveredBy?: string;
};

for (const viewport of focusObscurationViewports) {
  test(`keyboard focus is never obscured by overlays at ${viewport.width}x${viewport.height} (${viewport.name})`, async ({ page }, testInfo) => {
    testInfo.setTimeout(120_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    for (const path of focusObscurationRoutes) {
      await page.goto(path);
      await expect(page.locator("main").first()).toBeVisible();

      const headerPosition = await page.locator("header").first().evaluate((el) => getComputedStyle(el).position);
      expect(["sticky", "fixed"], `${path} global header must render in normal document flow`).not.toContain(headerPosition);

      const appBar = page.getByTestId("open-in-app-bar");
      if (await appBar.count()) {
        const appBarPosition = await appBar.first().evaluate((el) => getComputedStyle(el).position);
        expect(["sticky", "fixed"], `${path} OpenInAppBar must render in normal document flow`).not.toContain(appBarPosition);
      }

      const obscured: ObscuredFocusFinding[] = [];
      const maxSteps = 60;

      const checkActiveElement = async (direction: "forward" | "backward", step: number) => {
        const result = await page.evaluate(async () => {
          const active = document.activeElement;
          if (!active || active === document.body || active === document.documentElement) {
            return { skip: true };
          }

          // Wait for focus-triggered smooth scrolling (window or overflow container) to settle.
          let rect = active.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) {
            return { skip: true };
          }

          let prevTop = Math.round(rect.top);
          let prevLeft = Math.round(rect.left);
          let stableFrames = 0;
          for (let frame = 0; frame < 60 && stableFrames < 3; frame += 1) {
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
            rect = active.getBoundingClientRect();
            const top = Math.round(rect.top);
            const left = Math.round(rect.left);
            const inViewport = rect.bottom > 0 && rect.top < window.innerHeight
              && rect.right > 0 && rect.left < window.innerWidth;
            if (top === prevTop && left === prevLeft && (inViewport || frame >= 10)) {
              stableFrames += 1;
            } else {
              stableFrames = 0;
              prevTop = top;
              prevLeft = left;
            }
          }

          const describe = (el: Element) => {
            const cls = el instanceof HTMLElement && el.classList.length
              ? `.${Array.from(el.classList).slice(0, 3).join(".")}`
              : "";
            return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls}`;
          };

          if (
            rect.bottom <= 0
            || rect.top >= window.innerHeight
            || rect.right <= 0
            || rect.left >= window.innerWidth
          ) {
            return {
              skip: false,
              obscured: true,
              selector: describe(active),
              reason: `focused element is outside viewport (top=${Math.round(rect.top)}, bottom=${Math.round(rect.bottom)}, left=${Math.round(rect.left)}, right=${Math.round(rect.right)})`,
            };
          }

          const visibleLeft = Math.max(0, rect.left);
          const visibleRight = Math.min(window.innerWidth, rect.right);
          const visibleTop = Math.max(0, rect.top);
          const visibleBottom = Math.min(window.innerHeight, rect.bottom);
          const cx = Math.min(window.innerWidth - 1, Math.max(0, (visibleLeft + visibleRight) / 2));
          const cy = Math.min(window.innerHeight - 1, Math.max(0, (visibleTop + visibleBottom) / 2));

          const hitStack = document.elementsFromPoint(cx, cy);
          const topEl = hitStack[0];
          if (!topEl) {
            return { skip: false, obscured: false };
          }

          const isSelfOrRelated = topEl === active || active.contains(topEl) || topEl.contains(active);
          if (isSelfOrRelated) {
            return { skip: false, obscured: false };
          }

          const coveringOverlay = hitStack.find((el) => {
            if (el === active || active.contains(el) || el.contains(active)) return false;
            const pos = getComputedStyle(el).position;
            return pos === "fixed" || pos === "sticky" || el.tagName === "HEADER" || el.hasAttribute("data-open-in-app-bar");
          });

          if (coveringOverlay) {
            return {
              skip: false,
              obscured: true,
              selector: describe(active),
              reason: "focused element is covered by a fixed/sticky overlay or global chrome",
              coveredBy: describe(coveringOverlay),
            };
          }

          return { skip: false, obscured: false };
        });

        if (!result.skip && result.obscured) {
          obscured.push({
            direction,
            step,
            selector: result.selector ?? "unknown",
            reason: result.reason ?? "obscured",
            coveredBy: result.coveredBy,
          });
        }
      };

      for (let step = 1; step <= maxSteps; step += 1) {
        await page.keyboard.press("Tab");
        await checkActiveElement("forward", step);
      }

      for (let step = 1; step <= maxSteps; step += 1) {
        await page.keyboard.press("Shift+Tab");
        await checkActiveElement("backward", step);
      }

      expect(
        obscured,
        `${path} at ${viewport.width}x${viewport.height} had obscured focused elements`,
      ).toEqual([]);
    }
  });
}
