import type { UserIdentity } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";

/**
 * Binding a phone to the signed-in account and unbinding it again. Supabase Auth keeps both on the same user,
 * so a fan who signed up by email and binds a phone signs in to that same account with either.
 */

export class SignInMethodError extends Error {
  /** The code was refused: wrong or expired, which only the code's age can tell apart. */
  public constructor(message: string, public readonly codeRejected = false) {
    super(message);
  }
}

function bindMessage(error: { status?: number; code?: string; message: string }): string {
  if (error.code === "phone_exists") return "这个手机号已经是另一个账号的登录方式。请先用它登录那个账号并注销，或换一个号码。";
  if (/\p{Script=Han}/u.test(error.message)) return error.message;
  if (error.status === 429 || error.code?.startsWith("over_")) return "请求太频繁，请稍后再试。";
  if (error.code === "validation_failed") return "手机号格式不对。";
  return "没能完成，请稍后再试。";
}

/** Sends a code to the new phone (Supabase `phone_change`); the phone binds once that code is verified. */
export async function requestPhoneBind(phone: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ phone });
  if (error) throw new SignInMethodError(bindMessage(error));
}

export async function verifyPhoneBind(phone: string, code: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ phone, token: code, type: "phone_change" });
  if (!error) return;
  if (error.code === "otp_expired") throw new SignInMethodError("验证码不对或已过期，请检查或重新获取。", true);
  throw new SignInMethodError(bindMessage(error));
}

/** A sign-in method can be removed only while another remains; Supabase Auth refuses the last one as well. */
export function canUnbind(identities: readonly Pick<UserIdentity, "provider">[], provider: string): boolean {
  return identities.some((identity) => identity.provider === provider) && identities.length > 1;
}

export async function unbindPhone(): Promise<void> {
  const { data, error } = await supabase.auth.getUserIdentities();
  if (error) throw new SignInMethodError("没能完成，请稍后再试。");
  const identities = data.identities;
  const phone = identities.find((identity) => identity.provider === "phone");
  if (!phone) return;
  if (!canUnbind(identities, "phone")) throw new SignInMethodError("至少要保留一种登录方式。");
  const { error: unlinkError } = await supabase.auth.unlinkIdentity(phone);
  if (unlinkError) {
    throw new SignInMethodError(
      unlinkError.code === "single_identity_not_deletable" ? "至少要保留一种登录方式。" : "没能完成，请稍后再试。",
    );
  }
  // unlinkIdentity changes the user without emitting an auth event; a refresh carries the new user to the session.
  await supabase.auth.refreshSession();
}
