import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { test } from "./support/test.ts";

// The fixture publishes no 场馆动态, no 海外状态 and no 比一比, the state a fresh production release can be in.
// No entry may then lead to a page with nothing on it.

test("legacy /discover deep link redirects cleanly to the home page", async ({ app, screen }) => {
  await app.open("/discover");
  await expect(screen.getByRole("heading", "哪只是你的熊猫？")).toBeVisible();
});

test("with nothing published, 基地和动物园 lists no 场馆动态 or 归国熊猫", async ({ app, screen, browser }) => {
  const news = browser.waitForResponse(/\/api\/v2\/venue-news/);
  const overseas = browser.waitForResponse(/\/api\/v2\/overseas-status/);
  await app.open("/institutions");
  await Promise.all([news, overseas]);
  await expect(screen.getByText(fixture().zoo.name, { exact: false })).toBeVisible();
  await expect(screen.getByRole("link", "场馆动态")).toHaveCount(0);
  await expect(screen.getByRole("link", "归国熊猫")).toHaveCount(0);
});

test("once a return is published, 基地和动物园 offers 归国熊猫", async ({ app, screen, browser }) => {
  const { panda, zoo } = fixture();
  await browser.route(/\/api\/v2\/overseas-status/, (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        items: [
          {
            pandaSlug: panda.slug,
            stage: "returned",
            institutionSlug: zoo.slug,
            returnedOn: "2026-10-01",
            sourceUrl: "https://example.org/return",
            sourcePublisher: "测试来源",
            updatedAt: "2026-10-02T00:00:00Z",
          },
        ],
      },
    }),
  );
  await app.open("/institutions");
  await screen.getByRole("link", "归国熊猫").tap();
  await expect(screen.getByRole("heading", "归国熊猫")).toBeVisible();
});
