# User actions required

Items that need the owner: credentials, approvals or product decisions. Work that depends on them is skipped until they are done; everything else continues. Newest first within each group.

## Credentials and accounts

- **Ops alert webhook (`OPS_ALERT_WEBHOOK_URL`).** Both `.github/workflows/production-probe.yml` (failed production probes) and the API Worker (`zhipanda-v2-api` for 5xx errors, failed Cron cycles, new community contributions and account-deletion requests) send webhook alerts without PII when configured; leaving it unset keeps alerts off without affecting requests.
  - Set `OPS_ALERT_WEBHOOK_URL` (`https://...` webhook for Feishu, WeCom or generic JSON) as a GitHub Actions repository secret and as a Cloudflare Worker secret (`wrangler secret put OPS_ALERT_WEBHOOK_URL --name zhipanda-v2-api`).
  - Optionally set `OPS_ALERT_WEBHOOK_FORMAT` (`feishu`, `wecom` or `generic`, defaulting to `feishu`) as a GitHub Actions repository variable and Worker environment variable/secret if not using a Feishu bot webhook.

- **Supabase Auth: leaked-password protection.** The Supabase security advisor flags it as off (Authentication → Policies → Password security, which checks passwords against HaveIBeenPwned). Fans sign in with phone/email codes or Apple (where configured) and staff with email codes plus TOTP, so no password is in use today; turning it on costs nothing and covers any future password sign-in. It is an account setting, so it is yours to switch.

- **App builds and store release.** The EAS project is already linked in `apps/mobile/app.json` (`owner: "swayingwindmill"`, `extra.eas.projectId: "22e9d9ee-f59a-4e55-b2c4-2d160beca2e5"`, `#803`). Releasing `com.zhipanda.app` still needs an Apple Developer Program membership and a Google Play Console account, then `eas build` and `eas submit` (the same accounts cover the push and Apple Sign in credentials below). `apps/mobile/eas.json` already has the build profiles (Xcode 27.1 image via the `sdk-58` alias).

- **iOS development build.** Expo Go runs the app, but it cannot carry `react-native-nano-icons`, native Sign in with Apple, or remote push tokens (it shows PNG fallbacks instead). To see the real build on your iPhone, from `apps/mobile`:
  1. `npx eas-cli login` with the `swayingwindmill` Expo account that owns the linked EAS project.
  2. `npx eas-cli device:create` and open the link on the iPhone to register it (needs the Apple Developer Program membership; EAS asks for the Apple ID on the first iOS build and manages the certificates).
  3. `npx eas-cli build --profile development --platform ios`, then install it from the link or QR code EAS prints. On iOS 16 or later, turn on Settings → Privacy & Security → Developer Mode when asked.
  4. `npx expo start --dev-client` and open the project from the development build. Rebuild only when native dependencies or `app.json` plugins change; JavaScript changes reload as usual.
  - Without an Apple membership, `npx eas-cli build --profile development-simulator --platform ios` builds for the iOS Simulator on a Mac instead.

- **Push notifications (`#964`).** Code is in `main` (`#940`, `#1006`): `expo-notifications`, all 5 categories (`knowledge_update`, `correction`, `birthday_reminder`, `panda_news`, `venue_news`), same-day 08:00 CST merged birthday digest, daily push cap of 3 per account (`correction` exempt/prioritized, over-cap recorded as `daily_push_cap` while keeping in-app `station` messages), `knowledge_update` push defaulting to disabled (other 4 categories default enabled, `email` disabled), `DeviceNotRegistered` cleanup, sign-out token unregistration, and allowlisted deep links. What remains for the owner:
  - Apple Developer Program: create an APNs key and upload/manage it in EAS.
  - Firebase project: create the Android app and upload the FCM v1 service account key to EAS.
  - Optional: if Expo push security is enabled on the Expo account, set `EXPO_ACCESS_TOKEN` as a Worker secret (`wrangler secret put EXPO_ACCESS_TOKEN --name zhipanda-v2-api`).
  - Confirm whether to adjust the implemented defaults (3 pushes/CST day, `knowledge_update` push off by default). Mainland Android without GMS is out of scope for v1.

- **Phone OTP, Sign in with Apple, and WeChat (`#962`).** Phone OTP (`Send SMS` hook `POST /api/v2/auth/hooks/send-sms`, Aliyun `SmsSender`, bind/unlink on `/account`, phone-only SMS re-auth; `#969`) and Sign in with Apple (`expo-apple-authentication` + revocation token flow; `#939`) are in `main`. WeChat SDK integration is not yet implemented. What remains for the owner:
  - **Aliyun SMS**: complete enterprise verification, SMS signature and template approval; set `SEND_SMS_HOOK_SECRET`, `ALIYUN_SMS_ACCESS_KEY_ID`, `ALIYUN_SMS_ACCESS_KEY_SECRET`, `ALIYUN_SMS_SIGN_NAME`, and `ALIYUN_SMS_TEMPLATE_CODE` on `zhipanda-v2-api`; configure the Supabase Auth Send SMS Hook.
  - **Apple Developer**: membership, Services ID and Sign in with Apple key in Supabase Auth, plus `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, and `APPLE_TOKEN_ENCRYPTION_KEY` (and optional `APPLE_CLIENT_ID`, defaulting to `com.zhipanda.app`) on `zhipanda-v2-api` for token revocation.
  - **WeChat Open Platform**: register a mobile app (requires enterprise qualification and filing/listing info) to obtain AppID and AppSecret before implementing the WeChat SDK.

- **Photo media writes and Pandapia commercial license (`#961`).**
  - Set `CLOUDFLARE_ACCOUNT_ID` and `R2_MEDIA_WRITE_TOKEN` as GitHub Actions secrets so `.github/workflows/batch-operations.yml` (`media.import-photos`) can upload approved photos to R2.
  - Verify whether the Pandapia license permits commercial use (446 of 1,509 existing photos in `#961`).

- **Self-hosted collector V1 (`#915`, `services/collector`).** Option B live news ingestion is in `main` (`#941`), but continuous collection needs a host running the 52 default V1 targets (`bjzoo`, `douban_group`, `weibo_rsshub`) via `infra/collector/compose.minimal.yml` (see `docs/runbooks/collector-v1-deployment.md`). Set `NEWS_INGEST_TOKEN` on `zhipanda-v2-api`, and `ZHIPANDA_API_URL`, `ZHIPANDA_NEWS_INGEST_TOKEN`, plus OpenAI-compatible `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` on the collector host.

## Legal

- **Finalize the draft user agreement and privacy policy (`#963`).** Drafts live in `apps/web/features/legal/documents.ts` and render at `/{locale}/terms` and `/{locale}/privacy` (Chinese and English). Analytics consent and product events are already in `main` (`#968`), and `contactEmail` is already set to `hello@zhipanda.com`. Confirm whether to keep that email, ensure collected phone/third-party identifiers and usage-data wording match final plans, fill the remaining placeholders below, and flip `LEGAL_PUBLICATION.status` from `"draft"` to `"published"` (which removes the draft banner):

  - `[运营方名称]` / `[Operator name]` (`LEGAL_PUBLICATION.operator`)
  - `[生效日期]` / `[Effective date]` (`LEGAL_PUBLICATION.effectiveDate`)

## Product and content decisions

- **猜熊猫 tips and difficulty.** 433 questions are live, generated from the active release ([run 40374378674](https://github.com/SwayingWindmill/PandaAtlas/actions/runs/40374378674)): tips come from confirmed birth dates and current homes (201 have one), and 424 are `easy` because few pandas have a recorded current home. Hand-written recognition tips, or a rerun now that `2026.10.31.1` brought more current homes, would make them richer.

- **Which pandas the welcome suggests.** First launch offers living pandas that can be visited, youngest first, plus search. A curated list (the pandas most fans arrive for) would serve newcomers better; name the list or the rule.

- **Official posts (官方动态, 官方最近说).** The Option B news pipeline (`#941`) and refreshed curated venue news (`#1005`) are in `main`; continuous live feeds await deploying `services/collector` V1 above. Confirm which platforms/sources remain acceptable for long-term quotation.
- **On-site mode (我在基地) and wild areas (野外保护区).** Need zone maps, panda-area positions and wild-area places, which no data covers yet.
- **iOS lock-screen widget.** Needs a native widget extension and a development build; out of scope for the Expo-managed app until decided.
