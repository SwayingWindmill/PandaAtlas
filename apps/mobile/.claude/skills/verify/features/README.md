# 吱熊猫 verification map

This directory is the maintained source for verifying what a user can see and do in the mobile app. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- `node apps/mobile/scripts/verify-doctor.mjs --mode e2e` prints only `ok` lines, or `--mode preview` does for a preview-only check.
- The local stack is started by e2e from `apps/mobile/e2e.config.ts`. Every run seeds its own fixture, a zoo, a place and pandas with run-unique names, read in a journey with `fixture()` from `tests/support/fixture.ts`.
- A signed-in journey makes its own `@example.test` user with `signIn(app, screen, testEmail("<name>"))` from `tests/support/session.ts`. Codes are read from Mailpit.
- Never drive a stack this verification run did not start.

## Driving conventions

- Start each recipe on its own route with `app.open("<route>")`, not by tapping through from the home page.
- Find elements by role and accessible name (`screen.getByRole("radio", "攻略")`) or by `getByLabel`, never by position.
- Names are Chinese and exact. Copy them from the recipe.
- The local database is reused across runs. Names repeat with a run suffix (`runSuffix()`), and a marker on the map can hold earlier runs' zoos.

## Proof and skip reporting

- A passing journey is the proof. Run it with `--trace on`, and record the `file:line` you ran and the trace path under `apps/mobile/.e2e/results/`.
- A live look adds a screenshot and an accessibility-tree read of the state after the action.
- A write is proven by reading it back from a second screen.
- Report an entry point you could not reach with the command you tried and the unmet precondition. Never count it as verified through a different entry point.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph on the user-visible behavior, then four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with e2e`, `Gotchas`.

## Features

- [Panda profile](./panda-profile.md) covers a panda's own page: how it is today, 选它做我的熊猫, 关注, 见过, its family, its life, photos, links and sources.
- [Photo viewer](./photo-viewer.md) covers a panda's full-screen photos: paging, zoom, share and save.
- [Home, live hall, map and me](./explore.md) covers the 我的熊猫 home tab, choosing a panda, 认脸, `/live`, the 地图 tab (`我去过 N` passport, `?filter=visited`, `时间轴` button, and vertical timeline rail) and the 我 tab.
- [Compare, play, book & editorial](./compare-play-book.md) covers v4.5 比一比 (`/compare` + `/comparisons` redirect), pre-filled `/relationship?a=...&b=...`, `/play`, `/book`, `/learn`, `/returning`, `/pandas/[slug]/family`, and `/week` → `/on-this-day` redirect.
- [Venue page](./venue-page.md) covers a zoo's single-scroll detail page (`/institutions/[slug]`), `/institutions/[slug]/checkin` bundle check-in + `SouvenirTicket`, and 关注.
- [Wild habitat](./wild-habitat.md) covers the map's wild layer, the habitat sheet and a habitat's own page.
- [Sign-in](./sign-in.md) covers phone and email code sign-in, binding and unbinding a phone, resending a code, a wrong code, the welcome's follow after sign-in, renaming the account and signing out.
- [Collections and visits](./collections-visits.md) covers making, renaming, emptying and deleting a collection, bundle check-in (`/institutions/[slug]/checkin`), the 看猫手账 timeline (`/visits`), and `/following` dual-tab (`熊猫` / `场馆`).
- [Account and data](./account-privacy.md) covers the `登录方式` phone bind/unlink section, data export, account deletion confirmation, Apple/email/phone-only SMS re-verification on recent-auth expiry, notification preferences, and the first-follow push prompt.
- [Usage data and consent](./usage-consent.md) covers the first-launch usage-data sheet, the 设置 `帮助改进吱熊猫` switch, and the product events the app sends.
- [Error pages](./error-pages.md) covers 找不到页面 for an unknown link and the root error page when a screen throws.
- [Find pandas](./find-pandas.md) covers 找熊猫 search by name, pinyin initials and `#studbook`, multi-dimensional OR/AND chips, unified `匹配场馆` results, `画廊` / `列表` toggle, 最近看过, 最近搜索, match highlight, and the no-results suggestions.
- [Sharing a panda](./sharing.md) covers the share card and its QR code, copying and sharing the link, and the 生日卡.
