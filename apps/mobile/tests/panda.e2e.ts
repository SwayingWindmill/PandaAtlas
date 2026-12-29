import { stat } from "node:fs/promises";

import { expect } from "e2e";

import { fixture, runSuffix } from "./support/fixture.ts";
import { enterCode, expectSignedIn, openSignIn, signIn, testEmail } from "./support/session.ts";
import { test } from "./support/test.ts";

test("a panda's page tells its story, family, photos and sources", async ({ app, screen }) => {
  const { panda, zoo } = fixture();
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
  await expect(screen.getByText("2020年7月20日", { exact: false }).first()).toBeVisible();
  await expect(screen.getByText("E2E Photographer", { exact: false }).first()).toBeVisible();
  await screen.getByRole("button", /^资料来自/).tap();
  await expect(screen.getByRole("link", "来源，E2E Archive")).toBeVisible();

  await screen.getByRole("link", new RegExp(`选项丙${runSuffix()}，妈妈`)).tap();
  // She walks to the middle of the family tree, and from there leads to her own page.
  await expect(screen.getByRole("heading", `选项丙${runSuffix()}一家`)).toBeVisible();
  await screen.getByRole("link", new RegExp(`^${panda.name}，(儿子|女儿|孩子)`)).tap();
  await expect(screen.getByRole("heading", `${panda.name}一家`)).toBeVisible();
  await screen.getByRole("button", "回去").tap();
  await expect(screen.getByRole("heading", `选项丙${runSuffix()}一家`)).toBeVisible();
  await screen.getByRole("link", new RegExp(`^选项丙${runSuffix()}`)).tap();
  await expect(screen.getByRole("heading", `选项丙${runSuffix()}`)).toBeVisible();

  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("link", /^去.*看它$/).tap();
  await expect(screen.getByRole("heading", new RegExp(zoo.name.slice(0, 5)))).toBeVisible();
});

test("two pandas are connected through their family, and either can be another one", async ({ app, screen }) => {
  const { panda } = fixture();
  const mother = `选项丙${runSuffix()}`;
  await app.open(`/family/${panda.slug}`);
  await screen.getByRole("button", "换一只熊猫").tap();
  await screen.getByLabel("熊猫的名字").fill(mother);
  await screen.getByRole("button", new RegExp(`^${mother}`)).tap();
  await expect(screen.getByRole("heading", `${mother}一家`)).toBeVisible();

  await app.open(`/family/way?from=${panda.slug}&to=${panda.slug}`);
  await expect(screen.getByRole("heading", `两边都是${panda.name}`)).toBeVisible();
  await screen.getByRole("button", `换掉${panda.name}`).first().tap();
  await screen.getByLabel("熊猫的名字").fill(mother);
  await screen.getByRole("button", new RegExp(`^${mother}`)).tap();
  await expect(screen.getByRole("heading", new RegExp(`^${panda.name}是${mother}的`))).toBeVisible();
});

test("a link to a panda nobody knows says so", async ({ app, screen }) => {
  await app.open("/pandas/no-such-panda");
  await expect(screen.getByRole("heading", "没找到这只熊猫")).toBeVisible();
});

test("a guest's follow stays after a reload and goes along to the account", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `关注${panda.name}的消息`).tap();
  await expect(screen.getByRole("button", `不再关注${panda.name}`)).toBeVisible();
  await browser.reload();
  await expect(screen.getByRole("button", `不再关注${panda.name}`)).toBeVisible();

  await openSignIn(app, screen);
  await enterCode(screen, testEmail("guest-sync"));
  await expectSignedIn(screen);
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `不再关注${panda.name}`).tap();
  await expect(screen.getByRole("button", `关注${panda.name}的消息`)).toBeVisible();
});

test("a panda goes to a friend as a picture or a link", async ({ app, screen, browser }) => {
  await app.open("/pandas/he-hua-chengdu/share");
  await screen.getByRole("button", "复制链接").tap();
  await expect(screen.getByText("链接复制好了。")).toBeVisible();
  expect(await browser.evaluate(() => navigator.clipboard.readText())).toBe("和花 https://www.zhipanda.com/zh/pandas/he-hua-chengdu");

  const file = await browser.waitForDownload(() => screen.getByRole("button", "发这张图").tap());
  expect(file.suggestedFilename).toBe("zhipanda-he-hua-chengdu.png");
  // A drawn picture, not an empty canvas.
  expect((await stat(file.absolutePath)).size).toBeGreaterThan(20_000);
});

test("a mistake is reported after signing in, and shows up under 我指出的错误", async ({ app, screen }) => {
  const { panda } = fixture();
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("link", "哪里写错了").tap();
  await expect(screen.getByText("登录后就能告诉我们", { exact: false })).toBeVisible();

  await signIn(app, screen, testEmail("correct"));
  await app.open(`/pandas/${panda.slug}/correct`);
  await screen.getByRole("button", "告诉你们").tap();
  await expect(screen.getByText("选一项哪里不对。")).toBeVisible();
  await screen.getByRole("radio", "出生日期").tap();
  await screen.getByLabel("应该是什么").fill("2020 年 7 月 21 日出生");
  await screen.getByLabel("你在哪里看到的").fill("基地公告");
  await screen.getByLabel("网址，或书名和页码").fill("https://example.test/notice");
  await screen.getByRole("button", "告诉你们").tap();
  await expect(screen.getByText("收到了，谢谢你。", { exact: false })).toBeVisible();

  await app.open("/contributions");
  await expect(screen.getByRole("link", new RegExp(`^${panda.name}，.*还在核对$`))).toBeVisible();
});
