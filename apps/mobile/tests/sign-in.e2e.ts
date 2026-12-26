import { expect } from "e2e";

import {
  TEST_PHONES,
  enterPhoneCode,
  expectSignedIn,
  freshTestPhone,
  latestCode,
  mailCount,
  nextCode,
  openSignIn,
  signIn,
  testEmail,
} from "./support/session.ts";
import { test } from "./support/test.ts";

test("a fan signs in with an emailed code, stays signed in, and signs out", async ({ app, screen, browser }) => {
  await signIn(app, screen, testEmail("sign-in"));
  await browser.reload();
  await expectSignedIn(screen);
  await screen.getByRole("button", "退出登录").tap();
  await expect(screen.getByRole("link", "登录")).toBeVisible();
});

test("a wrong code is refused as wrong, and the field is cleared for another try", async ({ app, screen }) => {
  await openSignIn(app, screen);
  await screen.getByRole("button", "用邮箱登录").tap();
  await screen.getByLabel("邮箱").fill(testEmail("wrong-code"));
  await screen.getByRole("button", "获取验证码").tap();
  await screen.getByLabel("验证码").fill("000000");
  await expect(screen.getByText("验证码不对，请检查后再输入。")).toBeVisible();
  await expect(screen.getByLabel("验证码")).toHaveValue("");
});

test("a fan waits out the minute, asks for a new code, and signs in with it", async ({ app, screen }) => {
  const email = testEmail("resend");
  await openSignIn(app, screen);
  await screen.getByRole("button", "用邮箱登录").tap();
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByRole("button", "获取验证码").tap();
  const first = await latestCode(email);
  await expect(screen.getByRole("button", /^\d+ 秒后可重新发送$/)).toBeDisabled();

  const resend = screen.getByRole("button", "重新发送验证码");
  await expect(resend).toBeEnabled({ timeout: 70_000 });
  const sent = await mailCount(email);
  await resend.tap();
  const second = await nextCode(email, sent);
  expect(second).not.toBe(first);
  await expect(screen.getByRole("button", /^\d+ 秒后可重新发送$/)).toBeDisabled();

  await screen.getByLabel("验证码").fill(second);
  await expectSignedIn(screen);
});

test("a fan signs in by phone, and 我的账号 lists the phone as the only way to sign in", async ({ app, screen, browser }) => {
  const phone = await freshTestPhone(TEST_PHONES.signIn);
  await openSignIn(app, screen);
  // Phone is the first field; a number outside mainland China cannot ask for a code.
  await screen.getByLabel("手机号").fill("12345");
  await expect(screen.getByRole("button", "获取验证码")).toBeDisabled();
  await screen.getByLabel("手机号").fill("");
  await enterPhoneCode(screen, phone);
  await expectSignedIn(screen);

  await browser.reload();
  await expectSignedIn(screen);

  await app.open("/account");
  await expect(screen.getByText("手机号 199****0001")).toBeVisible();
  // The last sign-in method cannot be removed, so there is nothing to unbind.
  await expect(screen.getByRole("button", "去掉手机号")).toHaveCount(0);
  await expect(screen.getByText(/^邮箱 /)).toHaveCount(0);
});

test("a phone sign-in with a wrong code is refused, and the field is cleared", async ({ app, screen }) => {
  const phone = await freshTestPhone(TEST_PHONES.wrongCode);
  await openSignIn(app, screen);
  await screen.getByLabel("手机号").fill(phone);
  await screen.getByRole("button", "获取验证码").tap();
  await expect(screen.getByText("验证码发到了 199****0006")).toBeVisible();
  await screen.getByLabel("验证码").fill("000000");
  await expect(screen.getByText("验证码不对，请检查后再输入。")).toBeVisible();
  await expect(screen.getByLabel("验证码")).toHaveValue("");
});
