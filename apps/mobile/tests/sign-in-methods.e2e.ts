import type { Browser } from "@e2e-dev/web";
import type { Screen } from "e2e";
import { expect } from "e2e";

import { runScheduledCycles } from "./support/backend.ts";
import { fixture } from "./support/fixture.ts";
import {
  TEST_PHONES,
  TEST_SMS_CODE,
  enterPhoneCode,
  freshTestPhone,
  signIn,
  signInByPhone,
  testEmail,
} from "./support/session.ts";
import { test } from "./support/test.ts";

async function signOut(screen: Screen): Promise<void> {
  await screen.getByRole("button", "设置").tap();
  await screen.getByRole("button", "退出登录").tap();
  await expect(screen.getByRole("link", "登录")).toBeVisible();
}

async function rename(screen: Screen, name: string): Promise<void> {
  await screen.getByRole("button", "改名字").tap();
  await screen.getByLabel("名字").fill(name);
  await screen.getByRole("button", "保存").tap();
  await expect(screen.getByText(name).last()).toBeVisible();
}

async function forgetSession(browser: Browser): Promise<void> {
  await browser.evaluate(() => {
    localStorage.clear();
    return null;
  });
  await browser.reload();
}

test("an email fan binds a phone, then signs in to the same account by phone, and unbinds it again", async ({ app, screen }) => {
  const phone = await freshTestPhone(TEST_PHONES.bind);
  await signIn(app, screen, testEmail("bind-phone"));
  await rename(screen, "绑定手机的熊猫迷");

  await app.open("/account");
  await screen.getByRole("button", "绑定手机号").tap();
  await screen.getByLabel("手机号").fill(phone);
  await screen.getByRole("button", "获取验证码").tap();
  await screen.getByLabel("手机验证码").fill(TEST_SMS_CODE);
  await expect(screen.getByText("199****0002")).toBeVisible();
  await expect(screen.getByRole("button", "解绑手机号")).toBeVisible();

  await app.open("/me");
  await signOut(screen);
  await signInByPhone(app, screen, phone);
  // The same account: the name set while signed in by email is there.
  await expect(screen.getByText("绑定手机的熊猫迷").last()).toBeVisible();

  await app.open("/account");
  await screen.getByRole("button", "解绑手机号").tap();
  await expect(screen.getByText("未绑定")).toBeVisible();
  await expect(screen.getByRole("button", "绑定手机号")).toBeVisible();
});

test("a phone that already signs in to another account cannot be bound", async ({ app, screen }) => {
  const phone = await freshTestPhone(TEST_PHONES.taken);
  await signInByPhone(app, screen, phone);
  await signOut(screen);

  await signIn(app, screen, testEmail("bind-taken"));
  await app.open("/account");
  await screen.getByRole("button", "绑定手机号").tap();
  await screen.getByLabel("手机号").fill(phone);
  await screen.getByRole("button", "获取验证码").tap();
  await expect(
    screen.getByText("这个手机号已经是另一个账号的登录方式。请先用它登录那个账号并注销，或换一个号码。"),
  ).toBeVisible();
  await expect(screen.getByText("未绑定")).toBeVisible();
});

test("a guest's follow syncs to the account on a first phone sign-in", async ({ app, screen }) => {
  const { panda } = fixture();
  const phone = await freshTestPhone(TEST_PHONES.guestSync);
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `关注${panda.name}`).tap();
  await expect(screen.getByRole("button", `已关注${panda.name}，点按取消`)).toBeVisible();

  await app.open("/me");
  await screen.getByRole("button", "登录").tap();
  await enterPhoneCode(screen, phone);
  await expect(screen.getByRole("button", "改名字")).toBeVisible();
  await expect(screen.getByRole("link", "我的关注，1 只")).toBeVisible();
});

test("deleting a phone account frees the number: signing in again starts a new account", async ({ app, screen, browser }) => {
  const phone = await freshTestPhone(TEST_PHONES.deletion);
  await signInByPhone(app, screen, phone);
  await rename(screen, "注销前的名字");

  await app.open("/account");
  await screen.getByRole("button", "申请注销账号").tap();
  await screen.getByRole("button", "确认注销").tap();
  await expect(screen.getByText("已提交，等待处理")).toBeVisible();
  await runScheduledCycles();

  await forgetSession(browser);
  await signInByPhone(app, screen, phone);
  await expect(screen.getByText("注销前的名字")).toHaveCount(0);
});
