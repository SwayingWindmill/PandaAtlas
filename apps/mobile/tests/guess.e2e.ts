import type { Screen } from "e2e";
import { expect } from "e2e";

import { signIn, testEmail } from "./support/session.ts";
import { test } from "./support/test.ts";

// Questions are drawn at random from every published one, so any name may be the answer.
async function answer(screen: Screen, index: number, learnt?: string): Promise<{ correct: boolean; name: string }> {
  const names = screen.getByRole("group", "选一个名字").getByRole("button");
  await expect(names).toHaveCount(4);
  const known = learnt ? screen.getByRole("group", "选一个名字").getByRole("button", learnt) : null;
  await (known && (await known.count()) > 0 ? known.first() : names.nth(index % 4)).tap();
  const profile = screen.getByRole("button", /^看看(测试|选项)/);
  await expect(profile).toBeVisible();
  return {
    correct: await screen.getByRole("heading", /^认对了/).isVisible(),
    name: ((await profile.textContent()) ?? "").replace("看看", ""),
  };
}

test("a fan goes through a round of five faces", async ({ app, screen }) => {
  await app.open("/guess");
  await expect(screen.getByRole("heading", "这是谁？")).toBeVisible();
  await expect(screen.getByText("第 1 张，一共 5 张")).toBeVisible();

  for (let step = 0; step < 4; step += 1) {
    await answer(screen, step);
    await screen.getByRole("button", "下一张").tap();
  }
  await answer(screen, 4);
  await screen.getByRole("button", "看看结果").tap();
  await expect(screen.getByRole("heading", /^(只熊猫，你认得出了|还没有认得的脸)$/)).toBeVisible();

  await screen.getByRole("button", "再来五张").tap();
  await expect(screen.getByText("第 1 张，一共 5 张")).toBeVisible();

  await screen.getByRole("link", "更多玩法").tap();
  await expect(screen.getByRole("heading", "趣味挑战")).toBeVisible();
});

test("signed in, a panda named right joins the known pandas", async ({ app, screen }) => {
  await signIn(app, screen, testEmail("guess"));
  await app.open("/guess");
  let result = await answer(screen, 0);
  for (let step = 1; step < 5 && !result.correct; step += 1) {
    await screen.getByRole("button", "下一张").tap();
    result = await answer(screen, step, result.name);
  }
  expect(result.correct).toBe(true);

  await app.open("/book");
  await expect(screen.getByText("1 只", { exact: true })).toBeVisible();
  await expect(screen.getByRole("link", /^.+，.+认脸时认出$/)).toBeVisible();
});
