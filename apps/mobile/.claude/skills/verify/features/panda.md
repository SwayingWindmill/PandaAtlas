# A panda's page

A panda with no picture, or one that has died, has a page of its own: story, family on a hill, photos with credits, sources. A seated panda shows the same story on the hills.

## Sub-features

- `follow` is `关注<name>的消息` / `不再关注<name>`, kept on the phone for a guest and moved to the account at sign-in. A panda that has died has none.
- `share` is `/pandas/<slug>/share`: a picture (`发这张图`, `zhipanda-<slug>.png`), `发链接`, `复制链接`.
- `correct` is `/pandas/<slug>/correct`, for a signed-in fan; the answer comes back on `/contributions`.

## How to get to it (user POV)

- Search by name, tap a relative, or open a link.

## Driving it with e2e

- `tests/panda.e2e.ts`, and `tests/worst-case.e2e.ts` for long names and thirty cubs.

## Gotchas

- `/pandas/<slug>` of a seated panda goes to `/?panda=<slug>`.
