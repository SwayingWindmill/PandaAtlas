import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { isDeployedFeatureEnabled } from "../fixtures/deployment-features";

const engagementEnabled = isDeployedFeatureEnabled("engagement");
const notificationEnabled = isDeployedFeatureEnabled("notification");
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const AXE_TEST_TIMEOUT_MS = 60_000;
const MEI_XIANG_ID = "2939c16f-1938-5629-928c-b36b1d5cd6ed";

async function expectNoWcagViolations(page: Page, testInfo: TestInfo, attachmentName: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  await testInfo.attach(attachmentName, {
    body: Buffer.from(JSON.stringify(results, null, 2)),
    contentType: "application/json",
  });
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

async function mockSignedInSession(page: Page) {
  await page.route("**/api/identity/session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        accountId: "11111111-1111-1111-1111-111111111111",
        aal: "aal1",
        capabilities: [],
      }),
    });
  });
}

test("the filled pages of the account pass", async ({ page }, testInfo) => {
  testInfo.setTimeout(AXE_TEST_TIMEOUT_MS);
  const xiLun = "00000000-0000-4000-8000-000000000101";
  const reads: Record<string, unknown[]> = {
    favorites: [{ pandaId: xiLun, favoritedAt: "2026-07-18T00:00:00.000Z" }],
    "seen-pandas": [{ seenId: "s", pandaId: xiLun, seenOn: "2025-10-02" }],
    checkins: [{ checkinId: "v", placeId: "gone", visitedOn: "2025-10-02", note: "Rain" }],
    collections: [{ collectionId: "c", name: "To see", pandaIds: [xiLun], createdAt: "", updatedAt: "" }],
  };
  await mockSignedInSession(page);
  await page.route("**/api/engagement/**", (route) =>
    route.fulfill({ json: { items: reads[new URL(route.request().url()).pathname.split("/").at(-1)!] ?? [] } }));
  for (const [path, landmark] of [["me", "My favorites"], ["me/collections", "To see"], ["me/memories", "Pandas I have seen"]] as const) {
    await page.goto(`/en/${path}`);
    await expect(page.getByRole("region", { name: landmark }).getByRole("link", { name: /Xi Lun/ })).toBeVisible();
    await expectNoWcagViolations(page, testInfo, `axe-${path.replace("/", "-")}`);
  }
});

for (const { locale, path, favoriteVisible, seenVisible, favoritePrefix, seenPrefix } of [
  {
    locale: "zh",
    path: "/zh/pandas/mei-xiang",
    favoriteVisible: "已收藏",
    seenVisible: "已见过",
    favoritePrefix: "已收藏：",
    seenPrefix: "已见过：",
  },
  {
    locale: "en",
    path: "/en/pandas/mei-xiang",
    favoriteVisible: "Favorited",
    seenVisible: "Seen",
    favoritePrefix: "Favorited: ",
    seenPrefix: "Seen: ",
  },
]) {
  test(`${locale} Favorite and Seen toggles keep visible label at start of accessible name and mount status regions`, async ({
    page,
  }, testInfo) => {
    testInfo.setTimeout(AXE_TEST_TIMEOUT_MS);
    test.skip(!engagementEnabled, "The deployed Web build intentionally disables Engagement UI.");
    await mockSignedInSession(page);
    await page.route("**/api/engagement/favorites", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [{ pandaId: MEI_XIANG_ID, favoritedAt: "2026-07-29T00:00:00Z" }],
        }),
      });
    });
    await page.route(`**/api/engagement/seen-pandas/${MEI_XIANG_ID}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          pandaId: MEI_XIANG_ID,
          seenOn: "2026-07-29",
          placeId: null,
          note: null,
        }),
      });
    });

    await page.goto(path);

    const favoriteBtn = page.getByRole("button", { name: new RegExp(`^${favoritePrefix}`) });
    await expect(favoriteBtn).toHaveAttribute("aria-pressed", "true");
    await expect(favoriteBtn).toContainText(favoriteVisible);
    const favoriteAriaLabel = await favoriteBtn.getAttribute("aria-label");
    expect(favoriteAriaLabel?.startsWith(favoriteVisible)).toBe(true);

    const seenBtn = page.getByRole("button", { name: new RegExp(`^${seenPrefix}`) });
    await expect(seenBtn).toHaveAttribute("aria-pressed", "true");
    await expect(seenBtn).toContainText(seenVisible);
    const seenAriaLabel = await seenBtn.getAttribute("aria-label");
    expect(seenAriaLabel?.startsWith(seenVisible)).toBe(true);

    await expect(page.locator('[data-slot="status-region"][role="status"]')).toHaveCount(2);
    await expectNoWcagViolations(page, testInfo, `axe-profile-toggles-${locale}`);
  });
}

test("Notification Center email toggles expose unique category names without Disable email", async ({
  page,
}, testInfo) => {
  testInfo.setTimeout(AXE_TEST_TIMEOUT_MS);
  test.skip(!notificationEnabled, "The deployed Web build intentionally disables Notification UI.");
  await mockSignedInSession(page);
  await page.route("**/api/notification/inbox**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [], unreadCount: 0 }),
    });
  });
  await page.route("**/api/notification/preferences", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        { category: "knowledge_update", channel: "email", enabled: true, version: 1, updatedAt: "2026-07-30T00:00:00Z" },
        { category: "correction", channel: "email", enabled: false, version: 1, updatedAt: "2026-07-30T00:00:00Z" },
      ]),
    });
  });

  await page.goto("/en/me/inbox");
  const birthdayToggle = page.getByRole("button", { name: "Email notifications: Birthday Activity" });
  const majorToggle = page.getByRole("button", { name: "Email notifications: Major Activity" });

  await expect(birthdayToggle).toHaveAttribute("aria-pressed", "true");
  await expect(birthdayToggle).toContainText("Email notifications");
  await expect(birthdayToggle).not.toContainText("Disable email");

  await expect(majorToggle).toHaveAttribute("aria-pressed", "false");
  await expect(majorToggle).toContainText("Email notifications");

  await expectNoWcagViolations(page, testInfo, "axe-notification-center");
});

test("Email OTP login normalizes pasted codes, restores focus on Use another email, and links errors", async ({
  page,
}, testInfo) => {
  testInfo.setTimeout(AXE_TEST_TIMEOUT_MS);
  let attempt = 0;
  await page.route("**/api/auth/email-otp/start", async (route) => {
    attempt += 1;
    if (attempt === 1) {
      await route.fulfill({ status: 500, contentType: "application/json", body: '{"detail":"failed"}' });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
  });

  await page.goto("/auth/login?next=/en/me");
  await page.waitForLoadState("networkidle");
  const emailInput = page.getByLabel("Email");
  const sendBtn = page.getByRole("button", { name: "Send verification code" });
  await emailInput.fill("fan@example.com");
  await expect(sendBtn).toBeEnabled();
  await sendBtn.click();

  await expect(emailInput).toHaveAttribute("aria-invalid", "true");
  const describedBy = await emailInput.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  await expect(page.locator(`[id="${describedBy}"]`)).toHaveAttribute("role", "alert");
  await expectNoWcagViolations(page, testInfo, "axe-email-otp-error");

  await sendBtn.click();
  const otpInput = page.getByLabel("6-digit verification code");
  await expect(otpInput).toBeVisible();
  await expect(otpInput).not.toHaveAttribute("maxlength", "6");

  await otpInput.fill("123 456");
  await expect(otpInput).toHaveValue("123456");

  await otpInput.fill("654-321");
  await expect(otpInput).toHaveValue("654321");
  await expectNoWcagViolations(page, testInfo, "axe-email-otp-phase");

  await page.getByRole("button", { name: "Use another email" }).click();
  await expect(page.getByLabel("Email")).toBeFocused();
});
