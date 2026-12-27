# Things to read and hear

`/news` (what happened to pandas lately), `/learn` (articles, words, and asking a question when the API has it on), `/on-this-day`, `/sounds`, and the page for a link that leads nowhere.

## Sub-features

- `news` has what still goes on first (`正在发生`), then the rest (`最近`), for all pandas or the followed and the fan's own (`我关注的`). A row leads to the page of its first panda. The home page shows four of the last 45 days at most, without those about the fan's own panda.
- `on-this-day` tells today, then the next thirty days that have something. It leaves out pandas that have died.
- `sounds` plays one recording at a time, with who recorded it.

## How to get to it (user POV)

- `看全部近况`, under `熊猫近况` on the home page, for the news.
- `今天看点什么`, at the foot of the home page.

## Driving it with e2e

- `tests/reading.e2e.ts` and `tests/news.e2e.ts`. The fixture dates its two pieces of news three days and one day back.

## Gotchas

- Without a published catalogue a development build reads the drafts in `data/curation/learning/`.
