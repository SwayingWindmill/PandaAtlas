import type { App, Screen } from "e2e";
import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { test } from "./support/test.ts";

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
  const field = screen.getByLabel("名字或住的地方");
  await field.fill("没有这只");
  await expect(screen.getByText("没有叫这个名字的。")).toBeVisible();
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
  await expect(screen.getByRole("heading", "它是谁？")).toBeVisible();
});

test("the homes can be narrowed down, and lead to their pages", async ({ app, screen }) => {
  const { zoo } = fixture();
  const home = screen.getByRole("link", new RegExp(`^${zoo.facility}，`));
  await app.open("/places");
  await expect(home).toBeVisible();
  await screen.getByRole("radio", "国外").tap();
  await expect(home).toHaveCount(0);
  await screen.getByRole("radio", "全部").tap();
  await home.tap();
  await expect(screen.getByText(/只熊猫住在这里$/)).toBeVisible();
});

test("three faces are told apart, and stay known", async ({ app, screen }) => {
  await app.open("/faces");
  for (const next of ["下一只", "下一只", "看看这三只"]) {
    await expect(screen.getByRole("heading", "它是谁？")).toBeVisible();
    // Whoever it is, it is one of these; a wrong one says so and can not be pressed again.
    for (const name of ["和花", "青宝", "梦圆"]) {
      if ((await screen.getByText(/^猜对了/).count()) > 0) break;
      if (name === "梦圆") {
        // It has no photo here, and the letter that stands for it elsewhere would give it away.
        await expect(screen.getByText("照片没读出来")).toBeVisible();
        await expect(screen.getByText("梦", { exact: true })).toHaveCount(0);
      }
      await screen.getByRole("button", name).tap();
    }
    await screen.getByRole("button", next).tap();
  }
  await expect(screen.getByRole("heading", "三只都认出来了")).toBeVisible();
  await screen.getByRole("tab", "我的").tap();
  await expect(screen.getByLabel("认识的 3")).toBeVisible();
  await expect(screen.getByRole("link", "青宝")).toBeVisible();
});
