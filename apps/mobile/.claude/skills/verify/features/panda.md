# A panda's page

`/pandas/<slug>` is one panda: its photo, for some of them with the panda in front of its name, what it is likely doing now, its story, family, photos with credits, and sources.

## Sub-features

- `follow` is `关注<name>的消息` / `不再关注<name>`, kept on the phone for a guest and moved to the account at sign-in. A panda that has died has none.
- `mine` is `选它做我的熊猫`, shown for a living panda that is not the fan's own yet; it leads home.
- `share` is `/pandas/<slug>/share`: a picture (`发这张图`, `zhipanda-<slug>.png`), `发链接`, `复制链接`.
- `correct` is `/pandas/<slug>/correct`, for a signed-in fan; the answer comes back on `/contributions`.

- `近况` tells what happened to it lately, with the days of what still goes on, a photo of that day where there is one, and the page it was read on.

## How to get to it (user POV)

- Search by name, tap a relative, or open a link.

## Driving it with e2e

- `tests/panda.e2e.ts`, and `tests/worst-case.e2e.ts` for long names and thirty cubs.

## Gotchas

- A panda that has died has no clock line, no days to its birthday, no `关注` and no `选它做我的熊猫`.
- Without news there is no `近况` on the page.
