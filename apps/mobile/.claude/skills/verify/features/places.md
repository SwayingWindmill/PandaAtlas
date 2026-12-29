# Places and outings

`/places` is the map `熊猫在哪里`: the homes as faces on the earth, day and night as they are now, and a row of cards under it. The card in the middle is the home the map looks at.

`/institutions/<slug>` is a home: what time it is there, who lives there, how to go, what happened lately, who lived there. `我去了这里` opens `/institutions/<slug>/checkin`, where the fan taps who they met; `/visits` keeps those days.

## Sub-features

- `map` has `它们的家` and `谁搬家了`. A face picks its card; faces that stand for several homes (`成都等 21 处`) come closer; the chosen face or its card opens the page. `看全世界` goes out, `排成一列` lists the homes with `全部`, `国内`, `国外` and `有直播`.
- `hours` is the slider: up to a day ahead, with the light, the clocks and what they are likely doing. `回到现在` ends it.
- `here` is `从我的位置数起`: asks for the rough location, then sorts the homes by how far they are. It stays in memory only.
- `site` is `?site=<place slug>` on the page of somebody who runs several bases: that base alone, under its own name.
- `outing` keeps a day, the pandas met, a line of text and up to four photos. Photos stay on the phone.
- `offline` keeps an outing on the phone and sends it when the connection is back.

## How to get to it (user POV)

- `去看它` in the tab bar, then a card, a face or a line of the list; or `去看它` under a panda.

## Driving it with e2e

- `tests/places.e2e.ts`, `tests/offline.e2e.ts`.

## Gotchas

- The cards are a horizontal list: only those near the middle are in the page. Reach a certain home through `排成一列`.
- Faces that would lie under the words or the cards are hidden and cannot be pressed.
- The preview runs in a browser: two fingers, the glide and the permission sheet need a phone.
- The pandas are checkboxes on their photos, twelve at first; `看全部 N 只` shows the others.
