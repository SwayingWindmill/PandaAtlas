# The five tabs

`今天` is the fan's own panda, `熊猫` everyone, `认脸` a daily game, `去看它` the homes, `我的` what the fan has gathered.

## Sub-features

- `choose` shows `先挑一只熊猫` on `/` until one is chosen; `/choose` does the same from `我的`.
- `home` has the fan's panda in front of its name, its latest news where it has some and else the days it has lived, days to its birthday and the time there; then `熊猫近况` (see [reading](./reading.md)), what three others around the world are likely doing, one face to guess, `今天遇见它们` (six others a day), the next birthdays with the year as a ring, and `今天看点什么`. Before one is chosen, another panda stands there every day.
- `pandas` sorts by age (`按年纪`) or home (`按住处`), or keeps to the known (`认识的`) or followed (`关注的`), each on its cover photo. Only the photos near the screen are drawn, so a panda far down the wall is not in the page. `/search` finds by name, pinyin or place.
- `faces` asks for three faces a day, the same for every fan. Each shows a photo of the face and four names. A wrong choice shows its own face and can not be pressed again. The face guessed on `/` counts as one of the three.
- `places` lists the homes, with their clock, `看直播` where there is a stream, and `怎么去`.
- `me` has the fan's panda on its photo (tap it to change over), counts pandas known, pandas met and places been to, and shows every face the fan has learned and every panda met.

## How to get to it (user POV)

- Open the app; the bar at the bottom.

## Driving it with e2e

- `tests/home.e2e.ts`. The fixture publishes 和花, 梦圆 and 青宝, who can be guessed; 和花 and 青宝 have a layered photo that ships with the app. The other fixture pandas show their cover photo, or the first letter of their name.

## Gotchas

- Light and dark follow the phone. `认脸` is dark in both.
- Which face, stranger and sentences are shown depends on the day. Compare screenshots taken at the same `Date`.
