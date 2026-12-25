# Usage data and consent

On first launch a sheet over the home page asks whether 吱熊猫 may record usage. It links 《用户协议》 and 《隐私政策》, says what is and is not recorded, and offers `同意并继续` and `不同意`. Either answer closes it and the app works the same. Until the fan agrees, no event is queued or sent. After agreeing, the app queues product events (`app_open`, `panda_view`, `institution_view`, `panda_follow`, `checkin`, `share`, `sign_in_success`, `notification_open`, `guess_answer`, `onboarding_complete`) and sends them in batches to `POST /api/v2/events`, or `/api/v2/me/events` when signed in. 设置 has a `帮助改进吱熊猫` switch; turning it off stops recording and drops events not yet sent.

## Sub-features

- `consent-sheet` shows the first-launch sheet until it is answered (`analytics.consent` in storage).
- `consent-decline` closes the sheet; nothing is sent.
- `consent-accept` closes the sheet and records `onboarding_complete` and `app_open`.
- `panda-view` records a panda's own page (`/pandas/<slug>`, not its sub-pages) with `source`, the first segment of the previous route (`today`, `find`, `map`, `pandas`…), or `link` when the app opened on it.
- `analytics-switch` is `switch "帮助改进吱熊猫"` in 设置, in the group with 数据来源 and the legal pages.

## How to get to it (user POV)

- A fresh install: open the app on any route.
- 我, then 设置, then `帮助改进吱熊猫`.

## Driving it with e2e

Preconditions:

- The doctor passes for `e2e`. These journeys use `freshInstallTest`, so the sheet shows. Every other journey's `test` stores `analytics.consent = declined` first, so they never see the sheet and send nothing.

- **Decline.** Run `npx e2e run tests/onboarding.e2e.ts:10` from `apps/mobile`. It checks `heading "欢迎来到吱熊猫"`, both document links and `我们会记录哪些使用情况`, taps `button "不同意"`, opens a panda, reloads, waits past the send delay, and asserts no request reached `/api/v2/(me/)events`. `switch "帮助改进吱熊猫"` in 设置 is off.
- **Accept.** Run `npx e2e run tests/onboarding.e2e.ts:44`. It taps `button "同意并继续"`, opens `/pandas/<slug>`, and waits for the events POST whose body holds `panda_view` with `{ slug, source: "link" }`. The API answers 200 with `rejected: 0`, which means the rows were stored. It then turns the switch off in 设置 and checks it stays off after a reload.

## Gotchas

- Sends wait 2 s after the last event, and also go on background, foreground and reconnect. Wait at least that long before asserting nothing was sent.
- The API drops an event whose property is not a lowercase token or a boolean, and counts it in `rejected`. A slug with capitals or CJK is refused this way.
- A native-only path (push `notification_open`, Apple `sign_in_success`) is not reachable on the web build.
