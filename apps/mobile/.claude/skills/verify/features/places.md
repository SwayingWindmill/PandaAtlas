# Places and outings

`/places` is the map `熊猫在哪里`: the homes as faces on the earth, day and night as they are now, and a row of cards under it. The card in the middle is the home the map looks at.

`/institutions/<slug>` is a home: whether it is open now, which day to go, who lives there, three faces to guess, how to go, a ticket to stamp, what happened lately and where else to go. `今天去过了` on the ticket keeps today at once; after that, and through `补记以前去的`, `/institutions/<slug>/checkin` asks whom the fan met. `/visits` keeps those days.

`/live` shows the official cameras: what is live now, when the others start, and who is in front of them. The streams open in the browser of the phone.

## Sub-features

- `map` has `它们的家` and `谁搬家了`. A face picks its card; faces that stand for several homes (`成都等 21 处`) come closer; the chosen face or its card opens the page. `看全世界` goes out, `排成一列` lists the homes with `全部`, `国内`, `国外` and `有直播`.
- `hours` is the slider: up to a day ahead, with the light, the clocks and what they are likely doing. `回到现在` ends it.
- `here` is `从我的位置数起`: asks for the rough location, then sorts the homes by how far they are. It stays in memory only.
- `site` is `?site=<place slug>` on the page of somebody who runs several bases: that base alone, under its own name.
- `day` is `哪天去`: seven days, the morning and afternoon tickets, and the hour it is there. Only homes with hours in their record have it; the others tell them in words.
- `quiz` is `去之前，先认认它们`: up to three who live there. A wrong name can be followed by another guess.
- `ticket` is `去过了，留张票根`.
- `live` is one camera on each screen, `?at=<feed key>` first; a chart of the day with a line to pull; and two who share a camera, to be told apart.
- `reminder` is `开播时叫我`: one notification on this phone when the camera goes live the next time. A tap on it opens that camera.
- `outing` keeps a day, the pandas met, a line of text and up to four photos. Photos stay on the phone.
- `offline` keeps an outing on the phone and sends it when the connection is back.

## How to get to it (user POV)

- `去看它` in the tab bar, then a card, a face or a line of the list; or `去看它` under a panda.
- `熊猫直播` on the home page, or `看直播` at a home or under a panda that lives there.

## Driving it with e2e

- `tests/places.e2e.ts`, `tests/live.e2e.ts`, `tests/offline.e2e.ts`.

## Gotchas

- The cards are a horizontal list: only those near the middle are in the page. Reach a certain home through `排成一列`.
- Faces that would lie under the words or the cards are hidden and cannot be pressed.
- The preview runs in a browser: two fingers, the glide and the permission sheet need a phone.
- The preview cannot remind anybody and says so: `开播时叫我` needs a phone.
- `/live` needs the pandas of the cameras in the data: the pandas of the test stack are others, so the journey answers with its own. The production preview has the real ones.
- The pandas are checkboxes on their photos, twelve at first; `看全部 N 只` shows the others.
