import type { Browser } from "@e2e-dev/web";
import type { App, Screen } from "e2e";
import { expect } from "e2e";

import { runScheduledCycles } from "./support/backend.ts";
import { fixture } from "./support/fixture.ts";
import {
  TEST_PHONES,
  TEST_SMS_CODE,
  freshTestPhone,
  signIn,
  signInByPhone,
  testEmail,
} from "./support/session.ts";
import { test } from "./support/test.ts";

async function signOut(app: App, screen: Screen): Promise<void> {
  await app.open("/settings");
  await screen.getByRole("button", "退出登录").tap();
  await expect(screen.getByRole("link", "登录")).toBeVisible();
}

async function forgetSession(browser: Browser): Promise<void> {
  await browser.evaluate(() => {
    localStorage.clear();
    return null;
  });
  await browser.reload();
}

test("an email fan adds a phone, signs in to the same account with it, and takes it off again", async ({ app, screen }) => {
  const phone = await freshTestPhone(TEST_PHONES.bind);
  const email = testEmail("bind-phone");
  await signIn(app, screen, email);

  await app.open("/account");
  await screen.getByRole("button", "加上手机号").tap();
  await screen.getByLabel("手机号").fill(phone);
  await screen.getByRole("button", "获取验证码").tap();
  await screen.getByLabel("手机验证码").fill(TEST_SMS_CODE);
  await expect(screen.getByText("手机号 199****0002")).toBeVisible();

  await signOut(app, screen);
  await signInByPhone(app, screen, phone);
  await app.open("/account");
  // The same account: the address it was made with is there.
  await expect(screen.getByText(`邮箱 ${email}`)).toBeVisible();
  await screen.getByRole("button", "去掉手机号").tap();
  await expect(screen.getByText("还没有加手机号")).toBeVisible();
});

test("a phone that already signs in to another account cannot be added", async ({ app, screen }) => {
  const phone = await freshTestPhone(TEST_PHONES.taken);
  await signInByPhone(app, screen, phone);
  await signOut(app, screen);

  await signIn(app, screen, testEmail("bind-taken"));
  await app.open("/account");
  await screen.getByRole("button", "加上手机号").tap();
  await screen.getByLabel("手机号").fill(phone);
  await screen.getByRole("button", "获取验证码").tap();
  await expect(screen.getByText("这个手机号已经是另一个账号的登录方式。", { exact: false })).toBeVisible();
  await expect(screen.getByText("还没有加手机号")).toBeVisible();
});

test("deleting a phone account frees the number: signing in again starts a new account", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  const phone = await freshTestPhone(TEST_PHONES.deletion);
  await signInByPhone(app, screen, phone);
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `关注${panda.name}的消息`).tap();
  await expect(screen.getByRole("button", `不再关注${panda.name}`)).toBeVisible();

  await app.open("/account");
  await screen.getByRole("button", "申请注销").tap();
  await screen.getByRole("button", "确定注销").tap();
  await expect(screen.getByText("已提交，等待处理", { exact: false })).toBeVisible();
  await runScheduledCycles();

  await forgetSession(browser);
  await signInByPhone(app, screen, phone);
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("button", `关注${panda.name}的消息`)).toBeVisible();
});
