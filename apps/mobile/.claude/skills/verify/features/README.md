# 吱熊猫 verification map

This directory is the maintained source for verifying what a user can see and do in the mobile app. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- `node apps/mobile/scripts/verify-doctor.mjs --mode e2e` prints only `ok` lines, or `--mode preview` does for a preview-only check.
- The local stack is started by e2e from `apps/mobile/e2e.config.ts`. Every run seeds its own fixture, a zoo, a place and pandas with run-unique names, read in a journey with `fixture()` from `tests/support/fixture.ts`.
- A signed-in journey makes its own `@example.test` user with `signIn(app, screen, testEmail("<name>"))` from `tests/support/session.ts`. Codes are read from Mailpit.
- Never drive a stack this verification run did not start.

## Driving conventions

- Start each recipe on its own route with `app.open("<route>")`, not by tapping through from the home page.
- Find elements by role and accessible name (`screen.getByRole("tab", "熊猫")`) or by `getByLabel`, never by position.
- Names are Chinese and exact. Copy them from the recipe.
- The local database is reused across runs. Names repeat with a run suffix (`runSuffix()`).

## Proof and skip reporting

- A passing journey is the proof. Run it with `--trace on`, and record the `file:line` you ran and the trace path under `apps/mobile/.e2e/results/`.
- A live look adds a screenshot and an accessibility-tree read of the state after the action.
- A write is proven by reading it back from a second screen.
- Report an entry point you could not reach with the command you tried and the unmet precondition. Never count it as verified through a different entry point.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph on the user-visible behavior, then four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with e2e`, `Gotchas`.

## Features

- [The five tabs](./tabs.md): the home page and choosing a panda, everyone, search, 认脸, 去看它, 我的.
- [A panda's page](./panda.md): story, family, photos, follow, share, correct.
- [Places and outings](./places.md): a home's page, the ticket, 熊猫直播, 我去过的地方, offline.
- [Account, notices and consent](./account.md): sign-in, export and deletion, notifications, usage data.
- [Things to read and hear](./reading.md): 近况, 认识大熊猫, 那年今天, 听熊猫叫, a link that leads nowhere.
