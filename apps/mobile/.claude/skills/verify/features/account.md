# Account, notices and consent

`/settings` leads to everything about the fan: sign-in, `/account` (ways to sign in, export, deletion), `/notifications`, `/contributions`, the documents, and what is kept on the phone.

## Sub-features

- `sign-in` by phone code, or by email code after `用邮箱登录`; Apple on iOS. The phone is only offered where the sign-in service has it on (`phone-sign-in.ts`): the local stack has, production has not yet, so there the screen opens on the email.
- `privacy` asks for a fresh code when the last sign-in is old, then goes on with what was asked.
- `consent` is the first-launch sheet and the switch `帮助改进吱熊猫`. Nothing is recorded before `同意并继续`.

## How to get to it (user POV)

- The signpost at the top right of the fan's own panda (`到处走走`), then `账号和设置`.

## Driving it with e2e

- `tests/sign-in.e2e.ts`, `tests/sign-in-methods.e2e.ts`, `tests/account.e2e.ts`, `tests/first-launch.e2e.ts`.

## Gotchas

- Supabase spaces two codes to one number by 60 s: one test number per journey.
