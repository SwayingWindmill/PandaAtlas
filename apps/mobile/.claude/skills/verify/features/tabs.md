# The five tabs

`首页` is the fan's own panda, `熊猫` everyone, `认脸` a daily game, `去看它` the homes, `我的` what the fan has gathered.

## Sub-features

- `choose` shows `先挑一只熊猫` on `/` until one is chosen; `/choose` does the same from `我的`.
- `home` has the panda under its name, what time it is there, days lived and days to its birthday, today's three faces, its family, `今天遇见它们` (six others a day), `快过生日了` and `今天看点什么`. A few well-known pandas move: a clip lies over the still picture, unless the phone asks for less motion.
- `pandas` sorts by age (`按年纪`) or home (`按住处`), or keeps to the known (`认识的`) or followed (`关注的`), each on its cover photo. Only the photos near the screen are drawn, so a panda far down the wall is not in the page. `/search` finds by name, pinyin or place.
- `faces` asks for three faces a day, the same for every fan. Until a panda is known the four choices show whole faces, afterwards only names. A wrong choice shows its own drawn face and can not be pressed again.
- `places` lists the homes, with their clock, `看直播` where there is a stream, and `怎么去`.
- `me` has the fan's panda on its photo (tap it to change over), counts pandas known, pandas met and places been to, and shows every face the fan has learned and every panda met.

## How to get to it (user POV)

- Open the app; the bar at the bottom.

## Driving it with e2e

- `tests/home.e2e.ts`. The fixture publishes 和花, 萌兰 and 青宝, whose pictures ship with the app; the other fixture pandas show their cover photo, or the first letter of their name.

## Gotchas

- The panda comes out of its drawn face for two seconds on a cold start, after choosing, and after a right answer. What stands under it appears after that.
- Day and night follow the sun over the fan's panda. Compare screenshots taken at the same `Date`.
