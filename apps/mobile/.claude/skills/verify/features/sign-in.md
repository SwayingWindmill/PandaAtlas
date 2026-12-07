# Sign-in

The sign-in screen opens on a mainland phone number (fixed +86) and keeps email as the fallback behind `用邮箱登录`. A fan signs in with a six-digit code by SMS or email, which signs in as soon as the sixth digit is typed. SMS codes go through the Supabase Send SMS hook (`services/api` `POST /api/v2/auth/hooks/send-sms`, Aliyun behind `SmsSender`); locally only the test numbers in `infra/supabase/config.toml` `[auth.sms.test_otp]` work, with code `123456`, and they send nothing. On 账号与数据 the 登录方式 section binds or unbinds a phone on the same account; the last method cannot be removed. A new code can be asked for after a 60-second countdown. A wrong code, an expired code and too many requests each get their own message. The fan can rename the account, stays signed in across a reload, and signs out from 设置. A fan who picked pandas on the first-launch welcome and went to sign in comes back to them followed.

## Sub-features

- `sign-in-code` requests an email code and signs in with it.
- `sign-in-phone` requests an SMS code for a mainland number and signs in with it.
- `sign-in-phone-wrong-code` refuses a wrong SMS code.
- `bind-phone` binds a phone from 账号与数据, then signs in to the same account by phone, then unbinds it.
- `bind-phone-taken` refuses a phone that already signs in to another account.
- `phone-guest-sync` syncs a guest's follow on a first phone sign-in.
- `phone-deletion` deleting the account frees the phone number.
- `sign-in-apple` (iOS) signs in via `expo-apple-authentication` (`signInWithIdToken`) and best-effort exchanges/stores the Apple revocation token after account provisioning, merging local guest data automatically.
- `sign-in-wrong-code` refuses a wrong code.
- `sign-in-resend` counts down 60 seconds, then sends a new code.
- `welcome-follow-after-sign-in` keeps the welcome picks on the device and follows them once signed in.
- `sign-in-rename` renames the account from 我的.
- `sign-in-persist` keeps the session across a reload.
- `sign-out` signs out from 设置.

## How to get to it (user POV)

- 我的, then `登录`.
- Any action that needs an account while signed out, such as 关注 or 记下到访, sends the fan to `/sign-in`.

## Driving it with e2e

Preconditions:

- The doctor passes for `e2e`. Mailpit is part of local Supabase. The production preview cannot sign in.

- **Sign in, rename, reload, sign out.** Run `npx e2e run tests/sign-in.e2e.ts:6` from `apps/mobile`. `signIn` opens `/me`, taps `button "登录"`, fills `邮箱`, taps `获取验证码`, reads the code from Mailpit and fills `验证码`, which signs in by itself. The test then taps `button "改名字"`, fills `名字` with `竹子爱好者` and taps `保存`. The name stays after `browser.reload()`. `button "设置"` and then `button "退出登录"` leave `link "登录"` visible.
- **Wrong code.** Run `npx e2e run tests/sign-in.e2e.ts:25`. Filling `000000` shows `验证码不对，请检查后再输入。` and empties `验证码`.
- **Resend.** Run `npx e2e run tests/sign-in.e2e.ts:35`. It takes about 70 s: `button "<n> 秒后可重新发送"` stays disabled until `button "重新发送验证码"` is enabled, and the second code signs in.
- **Phone sign-in.** Run `npx e2e run tests/sign-in.e2e.ts:<line>` for `a fan signs in by phone` and `a phone sign-in with a wrong code`. `freshTestPhone` first frees the number through the fixture route `auth/release-phone`. The screen fills `手机号`, taps `获取验证码`, fills `验证码` with `123456`. 账号与数据 then shows `199****0001`, `未绑定` for email and no `button "解绑手机号"`.
- **Binding.** Run the journeys in `tests/sign-in-methods.e2e.ts`: bind and unbind (`button "绑定手机号"`, `手机号`, `手机验证码`, `button "解绑手机号"`), a taken phone, guest sync by phone, and deletion freeing the number.

## Gotchas

- Real SMS delivery is not covered anywhere: it needs the owner's Aliyun account, signature and template. Journeys use test numbers only.
- Each phone journey uses its own number from `TEST_PHONES` in `tests/support/session.ts`; add a number to `config.toml` before adding a journey. Supabase refuses a second code to one user within `[auth.sms] max_frequency`.
- `enterCode` (email) taps `用邮箱登录` first, because the screen opens on the phone field.

- Each journey uses its own address from `testEmail("<name>")`. Reusing one across journeys makes Supabase rate-limit the code.
- The session lives in browser storage, so a fresh e2e test starts signed out.
- Supabase answers a wrong and an expired code alike (`otp_expired`). The app calls a code expired only when it is older than `otp_expiry` (3600 s), so a journey cannot reach 已过期 without waiting an hour; the Web spec `apps/web/tests/smoke/email-otp-codes.spec.ts` covers it with a fake clock.
