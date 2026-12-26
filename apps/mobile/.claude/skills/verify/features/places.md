# Places and outings

`/institutions/<slug>` is a home: what time it is there, who lives there, how to go, what happened lately, who lived there. `我去了这里` opens `/institutions/<slug>/checkin`, where the fan taps who they met; `/visits` keeps those days.

## Sub-features

- `outing` keeps a day, the pandas met, a line of text and up to four photos. Photos stay on the phone.
- `offline` keeps an outing on the phone and sends it when the connection is back.

## How to get to it (user POV)

- 大家, then the home's name; or `去<place>看它` at the end of a panda's story.

## Driving it with e2e

- `tests/places.e2e.ts`, `tests/offline.e2e.ts`.

## Gotchas

- Pandas with a picture stand as checkboxes on a hill; the others are checkboxes of their names below it.
