# Collections, check-in, visits diary & following

A signed-in fan puts a panda into a new collection, finds it under 我的, renames it, empties it and deletes it after a confirmation. On a venue's single-scroll page (`/institutions/[slug]`), tapping the top `去过打卡` capsule opens `/institutions/[slug]/checkin` (`逛园打卡`) to pick the visit date (`今天` / `昨天` / `前天` / `更早` + stepper), batch-mark seen pandas from a 2-column 4:5 portrait tile grid + coverless checklist above the fold, and add an optional multiline `看猫小记` & 1–4 local photos below, producing a notched `SouvenirTicket` (`纪念票根` / `线下逛园纪念票根`) with `查看看猫日记` → `/visits`. The lower `FacilityVisits` section also records today's visit (`记下今天去过<facility>`). `/visits` (`看猫日记`) shows a neutral 3-column stat strip, a borderless `足迹地图` link → `/map?filter=visited`, and a yearly vertical journal timeline pairing each visit with `「」`-quoted notes, same-day seen pandas (`matchSeenPandasForVisit`), `查看纪念票根` modal sheet, and a `•••` menu → `删除这条记录` → confirmation modal. `/following` (`我的关注`) switches between `熊猫` (default) and `场馆` (with live `VenueActivityBar`, unfollow, `查看攻略`, `看直播`).

## Sub-features

- `collection-create` creates a collection from a panda's profile (加入合集).
- `collection-manage` renames, removes a panda, and deletes with a confirmation.
- `venue-bundle-checkin` opens `/institutions/[slug]/checkin`, supports backdating (`今天` / `昨天` / `前天` / `更早`), puts the 2-column resident grid above the fold and collapsible `看猫小记与实拍` below (1–4 local pre-resized 1200px JPEG photos stored under `visit-photos:v1` / `Paths.document/visit-photos/` without uploading to cloud or requiring Android `READ_MEDIA_IMAGES`) + selected `见过` pandas (`placeId`), and renders `SouvenirTicket` (`<ProgressRing size="regular" />`, up to 6 seen pandas without fallback to `institution.residents`) with an adaptive collage and `button "生成分享纪念长图"` (`captureRef` PNG export). While offline, signed-in bundle check-ins queue idempotently under `offline-checkin-queue:v1` (`queuedOffline` ticket notice) and flush automatically via `OfflineQueueBridge` upon reconnect; signed-out guest visit photos migrate to account scope on sign-in.
- `visit-record` records today's visit on a venue page (cloud when signed in, local guest storage when signed out).
- `visit-diary` renders `/visits` (`看猫日记`) vertical timeline with borderless `足迹地图` → `/map?filter=visited`, pending offline-queue sync bar (`N 条打卡暂存本机`), `「」`-quoted notes, 1–4 photo collage (`第 N 张现场实拍`), matched panda chips, `查看纪念票根` sheet, privacy note (`实拍仅存本机，可随时导出纪念票根保存`), and `•••` menu → confirmation modal removal (cleaning up associated local photos).
- `following-venues` switches `Segmented` on `/following` between `熊猫 N` and `场馆 M`.

## How to get to it (user POV)

- A panda's profile, then `加入合集`. 我的, then 我的合集, then a collection.
- A venue page (`/institutions/<slug>`), then top `去过打卡` → `/institutions/<slug>/checkin`, or lower `记下今天去过<facility>`. 我的, then 去过的基地 (`/visits`).
- 我的 → 关注 (`/following`), switching `熊猫` / `场馆`.

## Driving it with e2e

Preconditions:

- The doctor passes for `e2e`. Each journey signs in its own user.

- **Collection lifecycle.** Run `npx e2e run tests/collections-visits.e2e.ts:7` from `apps/mobile`. At the end, `button "删除合集"` opens `heading "删除「常去看的」？"`. Confirming returns to `heading "我的合集"`, and `button /^常去看的，/` has count 0.
- **Record and remove a visit.** Run `npx e2e run tests/collections-visits.e2e.ts:41` from `apps/mobile`. It opens the zoo, confirms `heading "参观攻略"`, then taps `button "记下今天去过<facility>"`. The result is `<today>去过`, and the button `今天已记下去过<facility>` is disabled. On `/visits` (`heading "看猫日记"`), `button /^管理.*去<facility>的记录$/` → `button /^删除.*去<facility>的记录$/` → `heading "删除这条记录？"` → `button "确认删除"` removes it, and `还没有到访记录。` shows.
- **Signed out.** Run `npx e2e run tests/collections-visits.e2e.ts:61`. Opens `/institutions/<slug>?tab=guide` signed out and records the visit locally via guest storage.
- **Bundle check-in, souvenir ticket, backdating & diary.** Run `npx e2e run tests/collections-visits.e2e.ts:73`, `npx e2e run tests/collections-visits.e2e.ts:105`, and `npx e2e run tests/photo-diary.e2e.ts`. Verifies `button /^去过打卡/`, backdating via `button "昨天"`, picking/removing 1–4 local photos, `看猫小记`, `checkbox /^<panda.name>/`, `button /^保存本次打卡/`, `当日实拍`, `button "生成分享纪念长图"` (>10 KB PNG download), reopening `纪念票根` on `/visits`, collage persistence across restarts, orphan cleanup on deletion confirmation, and `link "足迹地图"`.
- **Following venues tab.** Run `npx e2e run tests/follow-seen.e2e.ts:61`. Follows `zoo`, opens `/following`, switches `radio /^场馆 1/`, and verifies `link /^<zoo.name>/`.

## Gotchas

- The delete confirmation moves screen-reader focus with an API that exists only on native, so it is skipped on web. Native focus behavior is not covered by a web run.
- The confirmation replaces the screen, so its `删除合集` is the only one on screen.
