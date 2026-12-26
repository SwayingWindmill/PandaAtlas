import type { App, Screen } from "e2e";
import { expect } from "e2e";

import { releasePhone } from "./backend.ts";
import { fixture } from "./fixture.ts";

/**
 * Local test-OTP numbers (infra/supabase/config.toml [auth.sms.test_otp]); they all take TEST_SMS_CODE and send
 * nothing. One per journey: Supabase spaces two codes to the same number by 60 s.
 */
export const TEST_PHONES = {
  signIn: "19900000001",
  bind: "19900000002",
  taken: "19900000003",
  guestSync: "19900000004",
  deletion: "19900000005",
  wrongCode: "19900000006",
} as const;
export const TEST_SMS_CODE = "123456";

/** Frees a test number from earlier runs on this database, then returns it as the fan types it. */
export async function freshTestPhone(phone: string): Promise<string> {
  await releasePhone(`86${phone}`);
  return phone;
}

/** Completes the sign-in screen by phone; the screen opens on the phone field. */
export async function enterPhoneCode(screen: Screen, phone: string): Promise<void> {
  await screen.getByLabel("手机号").fill(phone);
  await screen.getByRole("button", "获取验证码").tap();
  await screen.getByLabel("验证码").fill(TEST_SMS_CODE);
}

/** Opens the sign-in page the way a fan does. */
export async function openSignIn(app: App, screen: Screen): Promise<void> {
  await app.open("/settings");
  await screen.getByRole("link", "登录").tap();
}

/** Only a signed-in fan has this on 账号和设置, where sign-in leads back to. */
export async function expectSignedIn(screen: Screen): Promise<void> {
  await expect(screen.getByRole("link", "我的账号")).toBeVisible();
}

/** Signs a new fan in by phone. */
export async function signInByPhone(app: App, screen: Screen, phone: string): Promise<void> {
  await openSignIn(app, screen);
  await enterPhoneCode(screen, phone);
  await expectSignedIn(screen);
}

/** A fresh local test address; each run signs up a new local Supabase user. */
export function testEmail(label: string): string {
  return `e2e-${label}-${Date.now()}@example.test`;
}

/** How many emails Supabase Auth has currently mailed to this address in Mailpit. */
export async function mailCount(email: string): Promise<number> {
  const mailpit = fixture().mailpitUrl;
  const search = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const body = (await search.json()) as { messages?: { ID: string }[] };
  return body.messages?.length ?? 0;
}

/** The newest six-digit code mailed after `previousCount` existing messages for this address. */
export async function nextCode(email: string, previousCount: number): Promise<string> {
  const mailpit = fixture().mailpitUrl;
  // Mail arrives a moment after the app asks for it; expect.poll waits for it without a fixed delay.
  let code = "";
  await expect
    .poll(
      async () => {
        const search = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
        const messages = ((await search.json()) as { messages?: { ID: string }[] }).messages ?? [];
        if (messages.length <= previousCount) return "";
        const id = messages[0]?.ID;
        if (!id) return "";
        const message = (await (await fetch(`${mailpit}/api/v1/message/${id}`)).json()) as { Text?: string; HTML?: string };
        code = /\b(\d{6})\b/.exec(`${message.Text ?? ""} ${message.HTML ?? ""}`)?.[1] ?? "";
        return code;
      },
      { timeout: 10_000, message: `No sign-in code reached ${email}` },
    )
    .toMatch(/^\d{6}$/);
  return code;
}

/** The newest six-digit code Supabase Auth mailed to this address (Mailpit, local stack only). */
export async function latestCode(email: string): Promise<string> {
  return nextCode(email, 0);
}

/** Signs a new fan in through the app's own screens, starting from 账号和设置. */
export async function signIn(app: App, screen: Screen, email: string): Promise<void> {
  await openSignIn(app, screen);
  await enterCode(screen, email);
  await expectSignedIn(screen);
}

/** Completes the sign-in screen the app has just opened; it returns to where the fan came from. */
export async function enterCode(screen: Screen, email: string): Promise<void> {
  // The screen opens on the phone field; email is the fallback below it.
  await screen.getByRole("button", "用邮箱登录").tap();
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByRole("button", "获取验证码").tap();
  // The sixth digit signs in on its own.
  await screen.getByLabel("验证码").fill(await latestCode(email));
}
