import type { Browser } from "@e2e-dev/web";
import type { Screen } from "e2e";
import { expect } from "e2e";

import { runSuffix } from "./support/fixture.ts";
import { openedTabs, recordOpenedTabs } from "./support/opened-tabs.ts";
import { test } from "./support/test.ts";

async function expectOpens(screen: Screen, browser: Browser, link: string, url: string): Promise<void> {
  await screen.getByRole("link", link).tap();
  await expect.poll(() => openedTabs(browser)).toContain(url);
}

test("an article, and a word it uses", async ({ app, screen }) => {
  await app.open("/learn");
  await screen.getByRole("link", "黑眼圈不是熬夜熬的：大熊猫眼斑从哪来、有什么用").tap();
  await expect(screen.getByText("提到大熊猫，几乎每个人第一个想到的都是那对", { exact: false })).toBeVisible();
  await expect(screen.getByRole("heading", "黑白配色里最显眼的一笔")).toBeVisible();

  await app.open("/learn");
  await screen.getByRole("link", "亚成体").tap();
  await expect(screen.getByRole("heading", "亚成体")).toBeVisible();
  await expect(screen.getByText("一岁半到性成熟前的大熊猫", { exact: false, visible: true })).toBeVisible();
});

test("那年今天 tells of a birthday today", async ({ app, screen }) => {
  await app.open("/on-this-day");
  await expect(screen.getByRole("link", new RegExp(`^选项丁${runSuffix()}，`))).toBeVisible();
});

test("a page that is not there leads back to the hills", async ({ app, screen }) => {
  await app.open("/no-such-page/at-all");
  await expect(screen.getByRole("heading", "这里没有熊猫")).toBeVisible();
  await screen.getByRole("button", "回到山坡上").tap();
  await expect(screen.getByRole("heading", /挑一只/)).toBeVisible();
});

test("账号和设置 leads to the two documents and to a letter with the version in it", async ({ app, screen, browser }) => {
  await recordOpenedTabs(browser);
  await app.open("/settings");
  await expect(screen.getByText(/^版本 \d+\.\d+\.\d+/)).toBeVisible();
  await expectOpens(screen, browser, "用户协议", "https://www.zhipanda.com/zh/terms");
  await expectOpens(screen, browser, "隐私政策", "https://www.zhipanda.com/zh/privacy");
  await screen.getByRole("button", "写信给我们").tap();
  await expect.poll(async () => (await openedTabs(browser)).find((url) => url.startsWith("mailto:"))).toBeTruthy();
  const mail = new URL((await openedTabs(browser)).find((url) => url.startsWith("mailto:"))!);
  expect(mail.pathname).toBe("hello@zhipanda.com");
  expect(mail.searchParams.get("body")).toMatch(/App 版本：\d+\.\d+\.\d+/);
});

test("signing in says what it agrees to", async ({ app, screen, browser }) => {
  await recordOpenedTabs(browser);
  await app.open("/sign-in");
  await expectOpens(screen, browser, "《用户协议》", "https://www.zhipanda.com/zh/terms");
  await expectOpens(screen, browser, "《隐私政策》", "https://www.zhipanda.com/zh/privacy");
});
