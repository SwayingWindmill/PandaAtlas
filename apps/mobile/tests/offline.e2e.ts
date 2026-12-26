import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { signIn, testEmail } from "./support/session.ts";
import { test } from "./support/test.ts";

// e2e has no offline switch: every API request fails and the browser says it is offline, as a lost connection does.
async function setOnline(browser: Browser, online: boolean): Promise<void> {
  if (online) await browser.unroute("**/api/v2/**");
  else await browser.route("**/api/v2/**", (route) => route.abort());
  await browser.evaluate((now) => {
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => now });
    window.dispatchEvent(new Event(now ? "online" : "offline"));
    return null;
  }, online);
}

const NOTICE = "没连上网，先看已经读到的。";

test("without a connection the app says so, and goes on once it is back", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  await app.open("/settings");
  await expect(screen.getByRole("link", "登录")).toBeVisible();
  await setOnline(browser, false);
  await expect(screen.getByText(NOTICE)).toBeVisible();
  await setOnline(browser, true);
  await expect(screen.getByText(NOTICE)).toHaveCount(0);

  await browser.route("**/api/v2/pandas/**", (route) => route.abort());
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByText("它的故事暂时没读出来。")).toBeVisible();
  await browser.unroute("**/api/v2/pandas/**");
  await screen.getByRole("button", "再试一次").tap();
  await expect(screen.getByRole("link", "哪里写错了")).toBeVisible();
});

test("started again without a connection, the app shows what it read last time, until that is cleared", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("link", "哪里写错了")).toBeVisible();

  await browser.route("**/api/v2/**", (route) => route.abort());
  await app.restart();
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("link", "哪里写错了")).toBeVisible();

  await app.open("/settings");
  await screen.getByRole("button", "清掉存下的图片和页面").tap();
  await expect(screen.getByRole("button", "清掉存下的图片和页面，清好了")).toBeVisible();
  await app.restart();
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByText("它的故事暂时没读出来。")).toBeVisible();
});

test("an outing written down without a connection is kept, and sent once it is back", async ({ app, screen, browser }) => {
  const { panda, zoo } = fixture();
  await signIn(app, screen, testEmail("offline-visit"));
  await app.open(`/institutions/${zoo.slug}/checkin`);
  await screen.getByRole("checkbox", panda.name).tap();
  await screen.getByLabel("想记的话").fill("弱网时记的");
  await setOnline(browser, false);
  await screen.getByRole("button", "记下来").tap();
  await expect(screen.getByText("先记在手机里", { exact: false })).toBeVisible();
  await screen.getByRole("button", "我去过的地方").tap();
  await expect(screen.getByText("弱网时记的", { exact: false, visible: true })).toBeVisible();

  const sent = browser.waitForResponse((response) => response.request.method === "POST" && /\/api\/v2\/me\/.*(visit|checkin)/.test(response.request.url) && response.status < 300);
  await setOnline(browser, true);
  await sent;
  await browser.reload();
  await expect(screen.getByText("弱网时记的", { exact: false, visible: true })).toBeVisible();
});
