import { expect } from "e2e";

import { fixture, runSuffix } from "./support/fixture.ts";
import { openedTabs, recordOpenedTabs } from "./support/opened-tabs.ts";
import { test } from "./support/test.ts";

test("a profile tells who the panda is, how it is today, its family and its life", async ({ app, screen }) => {
  const { panda, zoo } = fixture();
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
  await expect(screen.getByText(`雌性。住在${zoo.facility}。`)).toBeVisible();
  await expect(screen.getByLabel(/^来到世上，第 [0-9,]+ 天，[0-9]+ 岁$/)).toBeVisible();
  await expect(screen.getByLabel(/^下个生日，(还有 [0-9]+ 天|就是今天)，7月20日$/)).toBeVisible();

  await expect(screen.getByRole("heading", `${panda.name}的一家`)).toBeVisible();
  await expect(screen.getByRole("link", `妈妈，选项丙${runSuffix()}`)).toBeVisible();
  await expect(screen.getByRole("link", `爸爸，选项丁${runSuffix()}`)).toBeVisible();

  await expect(screen.getByRole("heading", `${panda.name}的经历`)).toBeVisible();
  await expect(screen.getByLabel("2020年7月20日，出生")).toBeVisible();
  await screen.getByRole("link", `2021年3月1日，搬到${zoo.facility}，现在还住在这里`).tap();
  await expect(screen.getByRole("heading", zoo.name)).toBeVisible();
});

test("a panda with little on record keeps what is known and asks for the rest", async ({ app, screen }) => {
  const { notice } = fixture();
  // 选项乙 has no photo, no recorded sex, birth or home, and no life events; only its mother is known.
  await app.open(`/pandas/${notice.slug}`);
  await expect(screen.getByRole("heading", notice.name)).toBeVisible();
  await expect(screen.getByText("还没有它的照片")).toBeVisible();
  await expect(screen.getByRole("link", `妈妈，选项丙${runSuffix()}`)).toBeVisible();
  await expect(screen.getByRole("heading", `${notice.name}的经历`)).toHaveCount(0);
  await expect(screen.getByLabel(/^来到世上/)).toHaveCount(0);
  // Only a panda recorded as alive can be chosen.
  await expect(screen.getByRole("button", `选${notice.name}做我的熊猫`)).toHaveCount(0);
  await screen.getByRole("button", "资料有误？告诉我们").tap();
  await expect(screen.getByText("登录后才能纠错", { exact: false })).toBeVisible();
});

test("找熊猫 shows who lives where, who was born when, and everyone", async ({ app, screen }) => {
  const { panda, notice, zoo } = fixture();
  const face = (name: string) => screen.getByRole("link", new RegExp(`^${name}`));
  await app.open("/find");
  // The fixture pandas live in Beijing time, so its clock is on top and leads to their zoo.
  await screen.getByRole("button", /^北京 \d\d:\d\d，/).tap();
  await expect(face(panda.name)).toBeVisible();

  await screen.getByRole("radio", "哪年生").tap();
  await expect(screen.getByRole("heading", "2020")).toBeVisible();
  await expect(face(panda.name)).toBeVisible();

  await screen.getByRole("radio", "全部").tap();
  await expect(face(notice.name)).toBeVisible();
  await screen.getByRole("button", "已离世").tap();
  await expect(face(notice.name)).toHaveCount(0);
  await screen.getByRole("button", "已离世").tap();
  await expect(face(notice.name)).toBeVisible();

  await screen.getByLabel("搜索熊猫").fill(runSuffix());
  await expect(screen.getByRole("heading", /^找到 \d+ 只$/)).toBeVisible();
  await expect(screen.getByRole("link", zoo.name)).toBeVisible();
  await expect(screen.getByRole("button", new RegExp(`^${panda.name}`))).toBeVisible();
  await screen.getByRole("button", "取消搜索").tap();
  await expect(face(notice.name)).toBeVisible();
});

test("a profile leads to the panda's zoo, its relations and a comparison", async ({ app, screen }) => {
  const { panda, zoo } = fixture();
  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("link", `去${zoo.facility}看它`).tap();
  await expect(screen.getByRole("heading", zoo.name)).toBeVisible();

  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("link", "它和别的熊猫是什么关系").tap();
  await expect(screen.getByRole("button", `第一只，${panda.name}`)).toBeVisible();

  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("link", "和别的熊猫比一比").tap();
  await expect(screen.getByRole("heading", "并排比一比")).toBeVisible();
});

test("venue exposes clickable live cam link and resident filter tabs", async ({ app, screen, browser }) => {
  const { notice, zoo } = fixture();

  await recordOpenedTabs(browser);
  await browser.route(new RegExp(`/api/v2/institutions/${zoo.slug}$`), async (route) => {
    const upstream = await route.fetch();
    const headers = Object.fromEntries(
      Object.entries(upstream.headers).filter(([name]) => !["content-length", "content-encoding"].includes(name.toLowerCase())),
    );
    if (upstream.status !== 200) {
      await route.fulfill({ status: upstream.status, headers, body: await upstream.text() });
      return;
    }
    const body = (await upstream.json()) as {
      institution: { profile?: Record<string, unknown> | null };
      residents: {
        pandaId: string;
        canonicalSlug: string;
        legacySlugs: string[];
        names: { languageTag: string; nameKind: string; value: string; isPrimary: boolean }[];
        facts: unknown[];
        hasFullBleedCover?: boolean;
      }[];
    };
    body.institution.profile = { ...(body.institution.profile ?? {}), liveCamUrl: "https://example.test/live" };
    if (body.residents.length < 2) {
      body.residents.push({
        pandaId: notice.id,
        canonicalSlug: notice.slug,
        legacySlugs: [],
        names: [{ languageTag: "zh-Hans", nameKind: "official", value: notice.name, isPrimary: true }],
        facts: [],
        hasFullBleedCover: false,
      });
    }
    await route.fulfill({ status: upstream.status, headers, body: JSON.stringify(body) });
  });

  await app.open(`/institutions/${zoo.slug}`);
  const liveLink = screen.getByRole("link", "看官方直播");
  await expect(liveLink).toBeVisible();
  await liveLink.tap();
  await expect.poll(async () => (await openedTabs(browser)).includes("https://example.test/live")).toBe(true);

  await expect(screen.getByRole("tab", { name: "全部 2", selected: true })).toBeVisible();
  const unseenTab = screen.getByRole("tab", "未见过 2");
  await expect(unseenTab).toBeVisible();
  await unseenTab.tap();
  await expect(screen.getByRole("tab", { name: "未见过 2", selected: true })).toBeVisible();
  await expect(screen.getByRole("link", notice.name)).toBeVisible();
});
