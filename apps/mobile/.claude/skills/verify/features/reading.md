# Things to read and hear

`/learn` (articles, words, and asking a question when the API has it on), `/on-this-day`, `/sounds`, and the page for a link that leads nowhere.

## Sub-features

- `on-this-day` tells today, then the next thirty days that have something. It leaves out pandas that have died.
- `sounds` plays one recording at a time, with who recorded it.

## How to get to it (user POV)

- The signpost at the top right of the fan's own panda, `到处走走`.

## Driving it with e2e

- `tests/reading.e2e.ts`.

## Gotchas

- Without a published catalogue a development build reads the drafts in `data/curation/learning/`.
