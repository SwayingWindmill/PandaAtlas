import type { SignInTarget } from "./session";

/** Supabase Auth refuses another code for the same address within a minute, so the resend waits as long. */
export const RESEND_SECONDS = 60;

/** How long a code stays valid: Supabase Auth's `otp_expiry` (infra/supabase/config.toml). */
export const CODE_LIFETIME_MS = 3_600_000;

export function secondsUntilResend(sentAt: number, now: number): number {
  return Math.max(0, Math.ceil((sentAt + RESEND_SECONDS * 1000 - now) / 1000));
}

/**
 * Supabase answers a wrong code and an expired one alike (`otp_expired`), so the age of the newest code
 * tells them apart: a code older than its lifetime has expired, a younger one was mistyped.
 */
export function rejectedCodeMessage(sentAt: number, now: number): string {
  return now - sentAt >= CODE_LIFETIME_MS
    ? "验证码已过期，请重新获取。"
    : "验证码不对，请检查后再输入。";
}

/** The Send SMS hook (services/api) words its refusals in Chinese for the fan; Auth passes them through. */
const HAN = /\p{Script=Han}/u;

export function signInMessage(
  error: { status?: number; code?: string; message: string },
  target: SignInTarget,
): string {
  if ("phone" in target && HAN.test(error.message)) return error.message;
  if (error.status === 429 || error.code?.startsWith("over_"))
    return "请求太频繁，请稍后再试。";
  if (
    error.code === "validation_failed" ||
    error.code === "email_address_invalid"
  ) {
    return "phone" in target ? "手机号格式不对。" : "邮箱格式不对。";
  }
  if (error.code === "sms_send_failed")
    return "短信暂时发不出去，请稍后再试或改用邮箱登录。";
  return "没能完成，请稍后再试。";
}
