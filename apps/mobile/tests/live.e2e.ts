import type { Browser } from "@e2e-dev/web";
import type { components } from "@zhipanda/api-client";
import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { openedTabs, recordOpenedTabs } from "./support/opened-tabs.ts";
import { test } from "./support/test.ts";

/** The pandas in front of the cameras, by the slugs the app knows them under. */
const ON_CAMERA = { huanlili: "欢黎黎", "fu-bao": "福宝", "bao-li": "宝力", "qing-bao": "青宝", "xin-bao": "鑫宝", "yun-chuan": "云川" };

/** The stack publishes made-up pandas only: answer with the ones the cameras are about. */
async function servePandasOnCamera(browser: Browser): Promise<void> {
  await browser.route(/\/api\/v2\/pandas(\?|$)/, async (route) => {
    const upstream = await route.fetch();
    const headers = Object.fromEntries(
      Object.entries(upstream.headers).filter(([name]) => !["content-length", "content-encoding"].includes(name.toLowerCase())),
    );
    const list = JSON.parse(await upstream.text()) as components["schemas"]["PublicPandaListDto"];
    const one = list.items.find((panda) => panda.canonicalSlug === fixture().panda.slug)!;
    const items = Object.entries(ON_CAMERA).map(([canonicalSlug, value], index) => ({
      ...one,
      pandaId: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      canonicalSlug,
      names: [{ value, nameKind: "official", isPrimary: true, languageTag: "zh-Hans" }],
    }));
    await route.fulfill({ status: 200, headers, body: JSON.stringify({ ...list, items }) });
  });
}

test("the cameras: what is on, the hours of a day, and who is who", async ({ app, screen, browser }) => {
  await recordOpenedTabs(browser);
  await servePandasOnCamera(browser);
  await app.open("/live");
  await screen.getByRole("button", "去熊猫频道看成都基地的直播").tap();
  await expect.poll(() => openedTabs(browser)).toContain("https://live.ipanda.com/xmcd/index.shtml");

  await expect(screen.getByRole("heading", /^现在 \d+:\d\d，\d 路在直播$/)).toBeVisible();
  await screen.getByRole("slider", "看哪个时候的直播").tap();
  await expect(screen.getByRole("heading", /^\d+:\d\d，\d 路在直播$/)).toBeVisible();

  await screen.getByRole("button", "第 1 只").tap();
  await expect(screen.getByRole("heading", /^(对，就是它|是另外一只)$/)).toBeVisible();
  await screen.getByRole("link", /^鑫宝，/).tap();
  await expect.poll(async () => new URL(await browser.url()).pathname).toBe("/pandas/xin-bao");
});
