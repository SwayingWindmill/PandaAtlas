import type { App, Screen } from "e2e";
import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { test } from "./support/test.ts";

/** However it is asked. */
const QUESTION = /^(它是谁|哪|谁是|这是谁|说的是哪|长大后)/;

async function chooseHeHua(app: App, screen: Screen): Promise<void> {
  await app.open("/");
  await screen.getByRole("button", /^和花，/).tap();
  await expect(screen.getByRole("heading", "和花")).toBeVisible();
}

test("a new fan picks a panda, and it is there the next time", async ({ app, screen }) => {
  await app.open("/");
  await expect(screen.getByRole("heading", "先挑一只熊猫")).toBeVisible();
  await chooseHeHua(app, screen);
  await expect(screen.getByRole("link", "它的故事")).toBeVisible();
  await screen.getByRole("tab", "我的").tap();
  await expect(screen.getByRole("link", "我的熊猫，和花")).toBeVisible();

  await app.restart();
  await expect(screen.getByRole("heading", "和花")).toBeVisible();
});

test("a fan changes over to another panda, from 我的 and from its own page", async ({ app, screen }) => {
  await chooseHeHua(app, screen);
  await screen.getByRole("tab", "我的").tap();
  await screen.getByRole("link", "我的熊猫，和花").tap();
  await screen.getByRole("button", /^梦圆，/).tap();
  await expect(screen.getByRole("heading", "梦圆")).toBeVisible();

  await app.open("/pandas/qing-bao");
  await screen.getByRole("button", "选它做我的熊猫").tap();
  await expect(screen.getByRole("link", "它的故事")).toBeVisible();
  await expect(screen.getByRole("heading", "青宝")).toBeVisible();
});

test("a fan finds a panda by name, with or without a picture", async ({ app, screen }) => {
  const { panda } = fixture();
  await app.open("/pandas");
  await screen.getByRole("link", "找熊猫").tap();
  const field = screen.getByLabel("名字、小名、生日或住的地方");
  await field.fill("zzzz");
  await expect(screen.getByText("没有叫「zzzz」的。")).toBeVisible();
  await field.fill(panda.name);
  await screen.getByRole("link", new RegExp(`^${panda.name}`)).tap();
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
});

test("the pandas can be seen by home, and by who the fan knows", async ({ app, screen }) => {
  const { zoo } = fixture();
  await app.open("/pandas");
  // The youngest of them stands first; those farther down are not drawn yet.
  await expect(screen.getByRole("link", /^青宝，/)).toBeVisible();
  await screen.getByRole("radio", "按住处").tap();
  await expect(screen.getByRole("heading", new RegExp(zoo.name.slice(0, 5))).first()).toBeVisible();
  await screen.getByRole("radio", "认识的").tap();
  await screen.getByRole("button", "去认脸").tap();
  await expect(screen.getByRole("heading", QUESTION)).toBeVisible();
});

test("a round of questions is played, and what was right at once stays known", async ({ app, screen }) => {
  await app.open("/faces");
  await screen.getByRole("button", "来五题").tap();
  const next = screen.getByRole("button", /^(下一题|看看这一轮)$/);
  const again = screen.getByRole("button", "再来五题");
  // There are few pandas here, so a round may be shorter than five.
  let asked = 0;
  for (; asked < 5 && (await again.count()) === 0; asked += 1) {
    await expect(screen.getByRole("heading", QUESTION)).toBeVisible();
    // Which one is right is up to chance. A wrong one says who it is and can not be pressed again.
    for (let tries = 0; tries < 4 && (await next.count()) === 0; tries += 1) {
      await screen.getByRole("button", /^(第 \d (张熊猫照片|对眼圈)|和花|青宝|梦圆)$/).first().tap();
    }
    await next.tap();
  }
  // The faces come in one after the other.
  await expect(screen.getByRole("link", /，认(对了|错过)$/)).toHaveCount(asked);
  const known = await screen.getByRole("link", /，认对了$/).count();
  await screen.getByRole("button", "回墙上").tap();
  await expect(screen.getByRole("heading", new RegExp(`^认识 ${known} 只`))).toBeVisible();
  await screen.getByRole("tab", "我的").tap();
  await expect(screen.getByLabel(`认识的 ${known}`)).toBeVisible();
});

test("a fan says who stands on the home screen, and its question goes on in the app", async ({ app, screen }) => {
  await app.open("/widgets");
  await expect(screen.getByRole("heading", "把它放到桌面")).toBeVisible();
  await screen.getByRole("link", "桌面上放谁，还没选").tap();
  await screen.getByRole("button", /^梦圆，/).tap();
  await expect(screen.getByRole("link", "桌面上放谁，现在是梦圆")).toBeVisible();

  // What the small widget opens: the panda it showed is asked about first.
  await app.open("/guess?who=qing-bao");
  await expect(screen.getByRole("heading", QUESTION)).toBeVisible();
  await screen.getByRole("button", "青宝").tap();
  await expect(screen.getByRole("button", /^(下一题|看看这一轮)$/)).toBeVisible();
});
