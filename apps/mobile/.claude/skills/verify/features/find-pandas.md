# Find pandas

找熊猫 has three ways to look at the pandas (`radio "在哪里"`, `radio "哪年生"`, `radio "全部"`) and one search over all of them. Every panda is a round face with its name; one tap opens its page.

## Sub-features

- `find-homes` lists the living pandas with a published home, grouped by the clock they share: `heading "北京 17:12"`, what they are probably doing, then each home with its faces. A home stands on black where the sun is down now. The strip on top (`button /^北京 \d\d:\d\d，/`) jumps to a clock. A panda whose birthday it is there has a pink ring and `今天生日`.
- `find-years` groups the pandas by year of birth; the strip on top (`button "跳到 2020 年"`) jumps to a year.
- `find-all` is a wall of every published face. The chips `在世`, `已离世`, `雄性`, `雌性` and `双胞胎` narrow it; tapping a chosen chip again takes it away.
- `find-search` replaces the page while `textbox "搜索熊猫"` has focus or text. Empty, it shows 最近看过 and 最近搜索. With text it shows `叫这个的地方` (`link` to the venue) and `找到 N 只` (`button /^<panda.name>/`). `button "取消搜索"` goes back.
- `find-initials` matches pinyin initials by prefix from the Latin names (`ml` finds 萌兰). Only a panda with no Latin name uses its slug. `#1237` or `1237` finds a studbook number.
- `find-recent` keeps up to 10 faces, recorded when a panda's page opens, and up to 8 searches, recorded when a result is opened.
- `find-random` (`button "随便看一只"`) opens any panda. `link "不知道它叫什么"` opens `/identify`.
- `find-identify` (`/identify`, optional `?institution=<slug>`) ranks living pandas by venue and visible traits offline, and hands two candidates to `/compare?a=...&b=...`. Venues with 2 or more residents also link to it.

## How to get to it (user POV)

- The 找熊猫 tab, or the route `/find`.

## Driving it with e2e

Covered by `tests/profile.e2e.ts` (the three views, a chip, search), `tests/identify.e2e.ts`, `tests/relationship.e2e.ts` and `tests/worst-case.e2e.ts`. Live look with the production preview (`node apps/mobile/scripts/preview-production.mjs`, then `http://localhost:8796`), 390 wide:

- **Clocks.** Tap `button /^柏林/`: the list goes to the clock of Berlin. The time and the dark homes follow the clock of the computer.
- **Search.** Type `ml` or `北京`. Type `zzqx`: `没有叫“zzqx”的熊猫` and the way to 现场认熊.
- **Recent.** Open one result, then focus the search again. `button "清空最近看过"` and `button "清空最近搜索"` empty each block.
- **Device storage.** The web build keeps the lists in `localStorage` under `recentPandaViews` and `recentPandaSearches`.

## Gotchas

- Another session may hold ports 8796 and 8797. Run a temporary copy of the preview script on other ports; do not end the other process.
- iOS uses the system search bar, so a recent search fills it through its ref `setText`. The web build does not exercise that path.
- The published list leaves out what is only in a panda's own record (many sexes, some life statuses), so the chips miss those pandas. The page says so.
