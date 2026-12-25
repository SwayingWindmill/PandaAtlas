# Home, live hall, map and me

The app opens on **我的熊猫**, the first of five tabs (**我的熊猫 / 认脸 / 找熊猫 / 地图 / 我**). There is no blocking welcome.

## Sub-features

- **我的熊猫** (`/`) asks `heading "哪只是你的熊猫？"` until a panda is chosen: a row of faces (one `button` per panda, named by it), then `就是它` and `从全部熊猫里选` (→ `/find`). Once chosen it shows that panda's photo, `heading "<name>"`, where it lives, `来到世上` and `下个生日`, `当地现在` with what it is probably doing, then `看看<name>` and `换一只`. Age, birthday and local time show only for a panda recorded as alive; a deceased one shows its dates. The choice stays on the device (`zhipanda:my-panda:v1`).
- Under it: `link "这是谁？去认脸"`, **接下来谁过生日** (living pandas only, a pink ring today), **你关注的 N 只**, **关注的最新动态** (signed in, and only with news), and links to 看直播, 听熊猫叫, 认识大熊猫, 熊猫日历 and 那年今天.
- A panda's own page has `button "选<name>做我的熊猫"`, which turns into `<name>是你的熊猫，去首页看它`. A deceased panda has none.
- **认脸** (`/guess`) plays rounds of five faces: `heading "这是谁？"`, `第 N 张，一共 5 张`, four names in `group "选一个名字"`. An answer shows the name over the photo, then `button "下一张"` and `button "看看<name>"`; after the fifth, `button "看看结果"` opens the count of pandas the fan knows, `button "再来五张"` and `button "看看我认识的熊猫"` (`/book`). A missed face comes back first on a later day. `link "猜今天的熊猫"` opens `/daily`, `link "更多玩法"` opens `/play`. The home teaser opens the next face of the same round.
- **此刻直播与作息** (`/live`) shows a 3-region global day/night pulse (`东亚 / 欧洲 / 北美`) + 3-column summary (`正在活跃 / 可看直播 / 午休或闭园`), 4 filter chips (`全部 / 有直播 / 正在活跃 / 海外`), photo-anchored active/nap venue cards with full `VenueActivityBar`, and compact nighttime resting rows.
- **地图** is a full-bleed map tab starting in the bottom `peek` detent (~34% max height) with filter pills (**全部 / 国内 / 海外 / 有直播 / 我去过 / 野生区**, auto-hidden when timeline opens; plus `/map?filter=visited` opening in `half`), globe/layer/timeline controls (`button "分布时间轴"`), visited pins with `primary` rings + lead `PandaThumb`s, a floating `全部场馆 | 我去过的` pill (`MapModePill`, `role="radio"`) anchored above the sheet, a full-header drag summary row (`调整面板高度` / `收起面板`) over the three-snap animated bottom sheet (`FootprintPassportCard` + `看猫日记` → `/visits`, `map-places` venue rows with `PandaThumb` and `lastVisited`, `DirectoryShortcut` → `/institutions`, without unselected `VenueFocusCard`), and the **分布时间轴** (`YearSheet` with `44pt` play/reset targets and vertical timeline rail).
- **我** (`/me`) opens on the pandas the fan knows: `heading "认识 N 只"`, how many were seen and how many faces were named, the newest faces (`link "<name>，见过"` or `，认出`), `button "去认脸"` (`再认 N 张认错的` when missed faces are due) and `button "认识的熊猫，全部"` (`/book`). With nobody known it says `heading "先认识一只"`. Above it, signed out: `button "登录"`; signed in: the name and `button "改名字"`; always `button "设置"`.
- Under it: the place with the fewest pandas left to know (`再认识 N 只，就认全了`, only once one of them is known), 去过的地方 (the latest three visits, `/visits`), and links with counts: `link "通知与提醒，N 条未读"`, `<year> 年度回顾` (signed in and only with records), `我的关注，N 只`, `我的合集，N 个`, `每日打卡，N 天`, `里程碑，N 个`, `我的纠错，N 条`. A count of 0 is not shown.
- A signed-out guest keeps follows, 见过, visits and collections on the device (`zhipanda:guest:*`); signing in merges them into the account. Faces named as a guest (`zhipanda:guest:games`) have no upload; they stay on the device and are still counted there after signing in.

## How to get to it (user POV)

- Open `/`; `/discover` and `/welcome` redirect to it.
- Tap a tab, or a link at the foot of the home page.

## Driving it with e2e

Preconditions:

- The doctor passes for `e2e`.

- **Home.** Run `npx e2e run tests/today.e2e.ts` from `apps/mobile`: choosing a panda, keeping it over a reload, choosing one from its own page, birthdays, followed pandas and their news.
- **认脸 and 更多玩法.** Run `npx e2e run tests/guess.e2e.ts` from `apps/mobile`.
- **Calendar.** Run `npx e2e run tests/calendar.e2e.ts` from `apps/mobile`.
- **First launch & `/welcome` redirect.** Run `npx e2e run tests/onboarding.e2e.ts` from `apps/mobile`.
- **Guest local-first & sign-in sync.** Run `npx e2e run tests/follow-seen.e2e.ts` and `npx e2e run tests/book.e2e.ts` from `apps/mobile`.
- **Map tab & wild habitats.** Run `npx e2e run tests/map.e2e.ts` from `apps/mobile` (covers top-right `分布时间轴`, wild habitats, and `/map?filter=visited`).
- **Dead ends & `/discover` redirect.** Run `npx e2e run tests/dead-ends.e2e.ts` from `apps/mobile`.

## Gotchas

- Headless Chromium used in CI E2E may have no audio hardware output device; `useSoundPlayer` catches backend playback rejections so UI toggling and page navigation stay stable offline/headless.
- Guest storage keys use the `zhipanda:guest:` prefix so `清除本地缓存` (`offline:` prefix) in Settings never clears user-recorded data.
- The fixture has none of the well-known pandas the home page offers first, so there it offers any living ones.
