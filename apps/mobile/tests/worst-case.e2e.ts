import type { Browser } from "@e2e-dev/web";
import type { components } from "@zhipanda/api-client";
import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { test } from "./support/test.ts";
import { LONG_NAMES, longNamed, WORST_CASE_PATHS, worstCase } from "./support/worst-case.ts";

// The fixture's public reads, rewritten into the worst case production data allows (tests/support/worst-case.ts):
// unbounded names, missing birth dates and covers, a parent with 30+ cubs, a venue with 120 residents. Each
// journey checks the screen still fits the 390-wide viewport and keeps what a fan needs reachable.

const [, LONG_ZH] = LONG_NAMES[0]!;

async function serveWorstCase(browser: Browser) {
  await browser.route(WORST_CASE_PATHS, async (route) => {
    const upstream = await route.fetch();
    const headers = Object.fromEntries(
      Object.entries(upstream.headers).filter(([name]) => !["content-length", "content-encoding"].includes(name.toLowerCase())),
    );
    if (upstream.status !== 200) return route.fulfill({ status: upstream.status, headers, body: await upstream.text() });
    const { pathname } = new URL(route.request.url);
    let worst = worstCase(pathname, await upstream.json());
    // The panda the journey opens is called the same in the list as on its own page.
    if (pathname === "/api/v2/pandas") {
      const list = worst as components["schemas"]["PublicPandaListDto"];
      const { slug } = fixture().panda;
      worst = { ...list, items: list.items.map((panda) => (panda.canonicalSlug === slug ? longNamed(panda) : panda)) };
    }
    await route.fulfill({ status: 200, headers, body: JSON.stringify(worst) });
  });
}

/** Text that reaches past the viewport's right edge outside a horizontal scroller, which a fan cannot read. */
async function overflowing(browser: Browser): Promise<string[]> {
  return browser.evaluate(() => {
    const scrolls = (element: Element) => ["auto", "scroll", "hidden"].includes(getComputedStyle(element).overflowX);
    const out: string[] = [];
    for (const element of document.querySelectorAll("body *")) {
      if (element.children.length > 0 || !element.textContent?.trim()) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.right <= window.innerWidth + 1) continue;
      let parent = element.parentElement;
      while (parent && !scrolls(parent)) parent = parent.parentElement;
      if (!parent) out.push(`${element.textContent.slice(0, 40)} → ${Math.round(rect.right)}`);
    }
    return out;
  });
}

test("a panda with a very long name, no birth date and 30 cubs stays inside the screen", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  await serveWorstCase(browser);
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("heading", LONG_ZH)).toBeVisible();
  await expect(screen.getByRole("link", "哪里写错了")).toBeVisible();
  expect(await overflowing(browser)).toEqual([]);
});

test("a family with 30 cubs and the map stay inside the screen", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  await serveWorstCase(browser);
  await app.open(`/family/${panda.slug}`);
  await expect(screen.getByRole("heading", `${LONG_ZH}一家`)).toBeVisible();
  expect(await overflowing(browser)).toEqual([]);
  await app.open("/places");
  await expect(screen.getByRole("heading", "熊猫在哪里")).toBeVisible();
  expect(await overflowing(browser)).toEqual([]);
  await screen.getByRole("button", "排成一列").tap();
  await expect(screen.getByRole("heading", /个地方$/)).toBeVisible();
  expect(await overflowing(browser)).toEqual([]);
});

test("a place with a very long name and 120 pandas stays inside the screen", async ({ app, screen, browser }) => {
  const { zoo } = fixture();
  await serveWorstCase(browser);
  await app.open(`/institutions/${zoo.slug}`);
  await expect(screen.getByRole("heading", /^\d+ 只住在这里$/)).toBeVisible();
  expect(await overflowing(browser)).toEqual([]);
});

test("the wall of all pandas goes on to its very last one", async ({ app, screen, browser }) => {
  const COUNT = 400;
  await browser.route(/\/api\/v2\/pandas(\?|$)/, async (route) => {
    const upstream = await route.fetch();
    const list = JSON.parse(await upstream.text()) as components["schemas"]["PublicPandaListDto"];
    const { slug } = fixture().panda;
    const one = list.items.find((panda) => panda.canonicalSlug === slug)!;
    // From the oldest to the youngest, so that the first of them stands at the end of the wall.
    const items = Array.from({ length: COUNT }, (_, index) => ({
      ...one,
      pandaId: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      canonicalSlug: `many-${index}`,
      names: [{ value: `第${index + 1}只`, nameKind: "official", isPrimary: true, languageTag: "zh-Hans" }],
      facts: one.facts.map((fact) => (fact.fieldKey === "birth_date" ? { ...fact, value: `${1990 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}-01` } : fact)),
    }));
    await route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify({ ...list, items }) });
  });
  await app.open("/pandas");
  await expect(screen.getByRole("link", new RegExp(`^第${COUNT}只`))).toBeVisible();
  await browser.mouse.move(195, 400);
  await browser.mouse.wheel(0, 1_000_000);
  await expect(screen.getByRole("link", /^第1只/)).toBeVisible();
  // Only what is near is drawn.
  await expect(screen.getByRole("link", new RegExp(`^第${COUNT}只`))).toHaveCount(0);
});
