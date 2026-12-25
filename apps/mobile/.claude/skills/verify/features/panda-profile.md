# Panda profile

A panda's page (`/pandas/[slug]`) opens on a dark stage: its photo, its name, who it is in a sentence, how many days it has lived, its next birthday and what time it is where it lives, then 选它做我的熊猫, 关注 and 见过. Below come 那年今天, its family, its life by year, more photos, how to tell its face, news, links and sources. A section with nothing on record is left out. The rules are the website's, in `packages/my-panda`.

## Sub-features

- `profile-stage` shows `来到世上`, `下个生日` and the local clock only for a panda recorded as alive. One that has died shows `出生` and `离世`. What is not settled says `待确认` or `有争议`; a birth or death written only in the panda's own record (`local.*`) is shown the same way (`兰宝`, `白君`).
- `profile-choose` is `button "选<名字>做我的熊猫"`, then `button "<名字>是你的熊猫，去首页看它"`. A panda not recorded as alive has no such button.
- `profile-family` has a `link "<关系>，<名字>"` for each relative, twelve at first, and `link "看家谱"`.
- `profile-life` has a row for each dated event. A row whose place has a page is a link: `2021年3月1日，搬到<场所>，现在还住在这里`.
- `profile-sources` is `button "资料来自 N 处"`, which opens the list of sources.
- `profile-bar`: 返回, 分享 and 更多 (加入合集, 资料有误) stay in sight. The bar takes the stage's colour with the name once the photo is gone, then the page's.

## How to get to it (user POV)

- 找熊猫, then a panda. Any face or name of a panda elsewhere in the app.
- 我的熊猫, then `看看<名字>`.

## Driving it with e2e

Preconditions:

- The doctor passes for `e2e`. `fixture().panda` is alive, born on 2020-07-20, with a home, two parents and two photos. `fixture().notice` has only a mother.

- **What it tells.** Run `npx e2e run tests/profile.e2e.ts` from `apps/mobile`.
- **关注 and 见过.** Run `npx e2e run tests/follow-seen.e2e.ts`.
- **Photos and sources.** Run `npx e2e run tests/photos-sources.e2e.ts`.
- **Live look with real data.** Start the production preview and open `/pandas/he-hua-chengdu` (few records), `/pandas/bao-li` (most sections), `/pandas/tuan-tuan-taipei` (has died, disputed parents) and `/pandas/pandora-sichuan-bronx-1937` (hardly any record).

## Gotchas

- The photo's height follows the window, so a screenshot in a very tall window shows a very tall photo.
