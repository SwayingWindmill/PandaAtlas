# Account and data

A signed-in fan opens 账号与数据 (`/account`) to manage bound sign-in methods (`登录方式`), request a JSON data export, or request account deletion. The `登录方式` section renders unconditionally for signed-in users above the privacy-request gate. When interactive authentication has lapsed (`auth.recentAuthRequired`), the app asks for explicit re-verification without auto-sending on mount (preferring Apple ID on iOS when signed in with Apple, otherwise email OTP, or SMS OTP for phone-only accounts), refreshes the session token, and retries any interrupted request automatically.

## Sub-features

- `sign-in-methods` shows `登录方式` on `/account` with `手机号` (masked as `199****0001` or `未绑定`) and `邮箱` (or `未绑定`). A fan without a bound phone sees `绑定` (`button "绑定手机号"`), which opens the `绑定手机号` card (`手机号` -> `获取验证码` -> `手机验证码` -> `绑定` / `取消`, auto-submitting at 6 digits; mainland `+86` only). When both phone and email are bound, `解绑` (`button "解绑手机号"`) appears with the footer `至少保留一种登录方式。两种都绑定后，用哪一种都能登录同一个账号。`. The last remaining method cannot be removed (`canUnbindPhone` in `sign-in-methods-section.tsx` hides `解绑手机号` when `email` is null, `canUnbind` in `sign-in-methods.ts` guards `unbindPhone()`, and Supabase Auth refuses `single_identity_not_deletable`).
- `privacy-export` requests a JSON data export, waits for the scheduled cycle, and downloads the file.
- `privacy-deletion` confirms account deletion with an optional reason before submitting.
- `privacy-recent-email-otp` handles `auth.recentAuthRequired` without auto-sending on mount and replays the interrupted action after verification. Priority order: on iOS when `authProvider === "apple"` and Apple Sign in is available, shows `通过 Apple 再次验证` (refreshing OAuth `amr` via `signInWithIdToken`) with a `改用邮箱验证码` fallback when an email exists; otherwise sends a code to `email` (`邮箱验证码`); for phone-only accounts (`email` null), falls back to SMS OTP (`手机验证码` via `signInWithOtp({ phone, options: { shouldCreateUser: false } })` and `verifyOtp({ phone, token, type: "sms" })`). Apple account deletion revokes the stored Apple refresh token.
- `notifications-push` lists all 5 notification categories (`birthday_reminder`, `panda_news`, `venue_news`, `knowledge_update`, `correction`) across `push` (`手机推送`), `station` (`App 内通知`), and `email` (`邮件`), silently syncs granted native Expo push tokens on sign-in, prompts OS permission on `开启手机通知` or explicit push toggle, unregisters the stored token on sign-out, and deep-links notification taps cleanly to allowlisted app routes.
- `first-follow-push-prompt` opens a bottom sheet (`role="dialog"`, `要接收<熊猫名>的提醒吗？`) once after a signed-in fan successfully follows a panda on native iOS/Android while push permission is `promptable` and `zhipanda.push.firstFollowPrompted.v1` is unset in AsyncStorage. The sheet places a bare `Bell` icon beside the title, shows the frequency copy (`不会打扰你` / `每天最多 3 条推送；同一天有多只熊猫过生日会合并成 1 条，百科微调默认不推送。`), and offers `开启提醒` (marks prompted, closes sheet, calls `registerPushDeviceForAccount(accountId, { promptPermission: true })`) and `暂不开启` (or Android back `onRequestClose`: marks prompted and closes permanently). Signed-out follows, cold start, and web (`unsupported`) never open the sheet; `/notifications` retains the manual enable entry.

## How to get to it (user POV)

- Sign in on `/me`, then open `/account` (我的 -> 设置 -> 账号与数据).

## Driving it with e2e

Preconditions:

- The doctor passes for `e2e`. Mailpit is part of local Supabase, and `tests/support/stack.ts` boots the dev/test-only E2E fixture API server (`POST /api/_test/e2e/auth/expire-recent`, `POST /api/_test/e2e/scheduled-cycles`).

- **Recent-auth lapse unlocks data export and downloads JSON.** Run `npx e2e run tests/account.e2e.ts:98` from `apps/mobile`. `expireRecentAuth(browser)` reads the current session's `accountId` and `amr` timestamp from `localStorage` and sets the dev/test-only recent-auth cutoff on the API via `/api/_test/e2e/auth/expire-recent`. `app.open("/account")` receives `403 auth.recentAuthRequired`, renders `button "发送验证码"` without auto-sending (`mailCount(email)` stays `1`), sends and verifies the second code (`邮箱验证码` -> `验证`), taps `申请导出`, runs `runScheduledCycles()`, reloads, and downloads `zhipanda-export-YYYY-MM-DD.json`.
- **Account deletion confirmation and mid-action re-verification retry.** Run `npx e2e run tests/account.e2e.ts:120`. `/account` opens directly to `button "申请注销账号"`; tapping `取消` dismisses `确定要注销吗？`; entering `注销原因`, expiring recent auth before tapping `确认注销`, and completing `发送验证码` -> `邮箱验证码` -> `验证` automatically retries the interrupted deletion POST (`已提交，等待处理` visible, `申请注销账号` count 0).

- **Bind and unbind phone on `/account`.** Run `npx e2e run tests/sign-in-methods.e2e.ts:39` (bind, re-sign in by phone, unbind via `button "绑定手机号"`, `手机号`, `获取验证码`, `手机验证码`, `button "解绑手机号"`), `:64` (already-taken phone refused), or `:94` (deleting a phone-only account frees the number). See [Sign-in](./sign-in.md) for phone test fixtures.

## Gotchas

- `登录方式` renders outside the privacy-request gate, so it stays visible while `/account` is loading or showing the re-verification card.
- SMS re-verification only runs for phone-only accounts (`email` is null, and not Apple-verified on iOS). Locally it relies on `infra/supabase/config.toml` `[auth.sms.test_otp]` numbers (`123456`); there is not yet an automated e2e journey covering `auth.recentAuthRequired` with SMS re-verification (`tests/sign-in-methods.e2e.ts:94` deletes on a fresh phone sign-in).
- `GoTrue` enforces `max_frequency = "1s"` between OTP emails to the same address; wait slightly over 1 second between initial sign-in and tapping `发送验证码` in fast browser runs.
- Because sign-in already places one email in Mailpit, wait for `messages.length > 1` with `nextCode(email, 1)` rather than `latestCode(email)`.
- The first-follow push prompt stays hidden on web builds because `checkNativePushPermission()` returns `"unsupported"` off native devices; verify native display on iOS/Android and pure trigger/storage rules via `src/features/notifications/first-follow-push-prompt.test.ts`.
