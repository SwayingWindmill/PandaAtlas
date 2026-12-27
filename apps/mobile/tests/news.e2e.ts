import type { Browser } from "@e2e-dev/web";
import type { components } from "@zhipanda/api-client";
import { expect } from "e2e";

import { openedTabs, recordOpenedTabs } from "./support/opened-tabs.ts";
import { test } from "./support/test.ts";

// The fixture tells of 青宝, three days into thirty of rest, and of 和花 and 梦圆, who played in the snow yesterday.
const RESTING = /^青宝，第 4 天，住进隔离圈舍/;
const SNOW = /^和花和梦圆，.*下了第一场雪/;

const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** The news with a photo of 青宝. */
async function servePhoto(browser: Browser, url: string): Promise<void> {
  await browser.route("**/api/v2/panda-news", async (route) => {
    const news = JSON.parse(await (await route.fetch()).text()) as components["schemas"]["PandaNewsDto"];
    const items = news.items.map((item) => (item.pandaSlugs.includes("qing-bao") ? { ...item, photos: [{ url, pandaSlug: "qing-bao", credit: "E2E 摄影" }] } : item));
    await route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify({ ...news, items }) });
  });
}

test("the home page tells the news of the fan's own panda on its photo, and of others below", async ({ app, screen }) => {
  await app.open("/");
  await expect(screen.getByRole("link", RESTING)).toBeVisible();
  await expect(screen.getByRole("link", SNOW)).toBeVisible();

  await screen.getByRole("button", /^和花，/).tap();
  await expect(screen.getByRole("heading", "和花")).toBeVisible();
  await expect(screen.getByText("下了第一场雪，", { exact: false }).first()).toBeVisible();
  await expect(screen.getByRole("link", RESTING)).toBeVisible();
  await expect(screen.getByRole("link", SNOW)).toHaveCount(0);
});

test("all news leads to the page of the panda, and from there to where it was read", async ({ app, screen, browser }) => {
  await recordOpenedTabs(browser);
  await app.open("/");
  await screen.getByRole("link", "看全部近况").tap();
  await expect(screen.getByRole("heading", "正在发生")).toBeVisible();
  await expect(screen.getByRole("heading", "最近")).toBeVisible();
  await screen.getByRole("link", RESTING).last().tap();
  await expect(screen.getByRole("heading", "近况").last()).toBeVisible();
  await expect(screen.getByText("今天是回国第 4 天。", { exact: false })).toBeVisible();
  await screen.getByRole("link", "看原文，E2E 日报").tap();
  await expect.poll(() => openedTabs(browser)).toContain("https://example.test/news");
});

test("news can be narrowed down to the pandas a fan follows", async ({ app, screen }) => {
  await app.open("/news");
  await expect(screen.getByRole("link", SNOW)).toBeVisible();
  await screen.getByRole("radio", "我关注的").tap();
  await expect(screen.getByText("你关注的熊猫最近没有消息。")).toBeVisible();

  await app.open("/pandas/qing-bao");
  await screen.getByRole("button", "关注青宝的消息").tap();
  await expect(screen.getByRole("button", "不再关注青宝")).toBeVisible();
  await app.open("/news");
  await screen.getByRole("radio", "我关注的").tap();
  await expect(screen.getByRole("link", RESTING)).toBeVisible();
  await expect(screen.getByRole("link", SNOW)).toHaveCount(0);
});

test("news with a photo leads the home page, as a plain line when the photo does not load", async ({ app, screen, browser }) => {
  await servePhoto(browser, PIXEL);
  await app.open("/");
  await expect(screen.getByRole("link", /^青宝，回国第 4 天，住进隔离圈舍/)).toBeVisible();
  await expect(screen.getByText("照片 E2E 摄影")).toBeVisible();

  await browser.unroute("**/api/v2/panda-news");
  await servePhoto(browser, "data:image/gif;base64,AAAA");
  await app.open("/");
  await expect(screen.getByRole("link", RESTING)).toBeVisible();
  await expect(screen.getByText("照片 E2E 摄影")).toHaveCount(0);
});
