# The five tabs

`今天` is the fan's own panda, `熊猫` everyone, `认脸` a quiz, `去看它` the homes, `我的` what the fan has gathered.

## Sub-features

- `choose` shows `先挑一只熊猫` on `/` until one is chosen; `/choose` does the same from `我的`.
- `home` has the fan's panda in front of its name, its latest news where it has some and else the days it has lived, days to its birthday and the time there; then `熊猫近况` (see [reading](./reading.md)), what three others around the world are likely doing, one face to guess, `今天遇见它们` (six others a day), the next birthdays with the year as a ring, and `今天看点什么`. Before one is chosen, another panda stands there every day.
- `pandas` sorts by age (`按年纪`) or home (`按住处`), or keeps to the known (`认识的`) or followed (`关注的`), each on its cover photo. Only the photos near the screen are drawn, so a panda far down the wall is not in the page. `/search` finds by name, nickname, pinyin, birthday (`7月4日`), studbook number or place, says why, and offers near names when nobody has the one asked for; the family tree and the website use the same `@zhipanda/my-panda/find`.
- `faces` asks rounds of five questions, from easy to hard. There are eleven kinds: a name for a photo and a photo for a name, the brown one, the cub it was, clues, its mother, twins, and four with the outlines of the eye patches. The tab is the wall, `认识 x / y`: whoever is known has a photo there, everybody else only a pair of eye patches. `来五题` opens the round over the whole screen (`/guess`). A wrong choice goes grey, says who it is and can not be pressed again. The right photo grows over the screen, with the eye patches outlined and the name behind the head. Whoever took more than one try is dark at the end, is asked again after two days, and does not count as known. A known face on the wall opens `/angles/<slug>`, all the photos it can be recognised in.
- The rules and the checked photos are in `packages/my-panda/src/questions`; the website plays the same rounds on `/games/guess`.
- `places` is the map of the homes; see [places](./places.md).
- `me` has the fan's panda on its photo (tap it to change over), counts pandas known, pandas met and places been to, and shows every face the fan has learned and every panda met.
- `widgets` (`/widgets`, from `把它放到桌面` in `我的` on a phone) shows the three widgets for the home screen on a carousel, says who stands on them, and how to put them there; Android has a button for that. The app draws their pictures for the next days while it is open (`src/features/widgets`): `我的熊猫` has the panda before its name, a pink number when something is counted and pink all over on its birthday; `谁醒着` four pandas; `每天一题` a question that is answered on the home screen. The small one opens `/guess?who=<slug>`, a round that starts with that panda.

## How to get to it (user POV)

- Open the app; the bar at the bottom.

## Driving it with e2e

- `tests/home.e2e.ts`. The fixture publishes 和花, 梦圆 and 青宝, who can be guessed, so a round there is shorter than five; 和花 and 青宝 have a layered photo that ships with the app. The other fixture pandas show their cover photo, or the first letter of their name.

## Gotchas

- The web has no widgets, so `我的` has no way to `/widgets` there; the page itself opens. To see a real one, build the Android app, press `放到桌面`, and read what it was given from `shared_prefs/expo.modules.widgets.xml`. What an empty widget shows is made at build time, and Gradle does not notice a change to `tiles.android.tsx`: delete `node_modules/expo-widgets/android/build` first.
- Light and dark follow the phone. `认脸` is dark in both.
- Which face, stranger and sentences are shown depends on the day. Compare screenshots taken at the same `Date`.
