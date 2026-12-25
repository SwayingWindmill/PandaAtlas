import { expect } from "e2e";

import { runScheduledCycles } from "./support/backend.ts";
import { fixture } from "./support/fixture.ts";
import { signIn, testEmail } from "./support/session.ts";
import { test } from "./support/test.ts";

test("a new fan picks a panda and it stays on the home page", async ({ app, screen, browser }) => {
  await app.open("/");
  await expect(screen.getByRole("heading", "哪只是你的熊猫？")).toBeVisible();
  await expect(screen.getByText("关注的最新动态")).toHaveCount(0);
  await screen.getByRole("button", "就是它").tap();
  await expect(screen.getByRole("button", "换一只")).toBeVisible();
  await browser.reload();
  await expect(screen.getByRole("button", "换一只")).toBeVisible();
  await expect(screen.getByRole("heading", "哪只是你的熊猫？")).toHaveCount(0);

  await screen.getByRole("button", "换一只").tap();
  await expect(screen.getByRole("heading", "哪只是你的熊猫？")).toBeVisible();
  await screen.getByRole("button", "不换了").tap();
  await expect(screen.getByRole("button", "换一只")).toBeVisible();
});

test("a panda chosen on its own page tells its age and next birthday at home", async ({ app, screen }) => {
  const { panda } = fixture();
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `选${panda.name}做我的熊猫`).tap();
  await screen.getByRole("button", `${panda.name}是你的熊猫，去首页看它`).tap();
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
  // stack.ts publishes it as alive, born on 2020-07-20.
  await expect(screen.getByLabel(/^来到世上，第 [0-9,]+ 天，[0-9]+ 岁$/)).toBeVisible();
  await expect(screen.getByLabel(/^下个生日，(还有 [0-9]+ 天|就是今天)，7月20日$/)).toBeVisible();
  await screen.getByRole("button", `看看${panda.name}`).tap();
  await expect(screen.getByRole("button", `${panda.name}是你的熊猫，去首页看它`)).toBeVisible();
});

test("home leads to 看直播 and 认脸", async ({ app, screen }) => {
  await app.open("/");
  await screen.getByRole("link", "看直播").tap();
  await expect(screen.getByRole("heading", "此刻直播与作息")).toBeVisible();
  await app.open("/");
  await screen.getByRole("link", "这是谁？去认脸").tap();
  await expect(screen.getByRole("heading", "这是谁？")).toBeVisible();
});

test("home lists what the latest release changed for a followed panda", async ({ app, screen }) => {
  const { panda } = fixture();
  await signIn(app, screen, testEmail("today"));
  await app.open("/");
  await expect(screen.getByText("关注的最新动态")).toHaveCount(0);

  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `关注${panda.name}`).tap();
  await expect(screen.getByRole("button", `已关注${panda.name}，点按取消`)).toBeVisible();

  // The fixture release is projected into the updates feed by the scheduled cycle.
  await runScheduledCycles();
  await app.open("/");
  // stack.ts publishes the panda with its parents and its home in this run's release.
  const row = screen.getByRole("button", new RegExp(`^${panda.name}，新收录、家谱有新记录、住处有新记录，`));
  await expect(row).toBeVisible();
  await row.tap();
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
});

test("home shows whose birthday it is, and the pandas a fan follows", async ({ app, screen }) => {
  const { panda } = fixture();
  const optionD = panda.name.replace("测试熊猫", "选项丁");
  // stack.ts gives 选项丁 a birthday today. Every run's 选项丁 shares it, so on a database used before the row
  // may hold only earlier runs' ones; 那年今天 lists them all.
  await app.open("/");
  await expect(screen.getByRole("link", /^选项丁.+，今天 [0-9]+ 岁$/).first()).toBeVisible();
  await app.open("/on-this-day");
  // e2e normalizes accessible names (collapsing `　` to an ASCII space) before matching RegExp patterns.
  await expect(screen.getByRole("link", new RegExp(`^[0-9.]+\\s+[0-9]+，${optionD} [0-9]+ 岁生日，`))).toBeVisible();

  await signIn(app, screen, testEmail("strip"));
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `关注${panda.name}`).tap();
  await expect(screen.getByRole("button", `已关注${panda.name}，点按取消`)).toBeVisible();
  await app.open("/");
  await expect(screen.getByRole("heading", "你关注的 1 只")).toBeVisible();
  await screen.getByRole("link", panda.name).tap();
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
});

test("听熊猫叫 opens 声音图鉴", async ({ app, screen }) => {
  await app.open("/");
  await screen.getByRole("link", "听熊猫叫").tap();
  await expect(screen.getByRole("heading", "声音图鉴")).toBeVisible();
  await expect(screen.getByText("实听原声", { exact: false })).toBeVisible();
  await expect(screen.getByRole("button", "播放大熊猫轻声鸣叫")).toBeVisible();
  await expect(screen.getByRole("heading", "大熊猫如何发声")).toBeVisible();
});
