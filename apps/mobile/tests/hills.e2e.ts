import type { Browser } from "@e2e-dev/web";
import type { App, Screen } from "e2e";
import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { test } from "./support/test.ts";

// The hills are one picture, so the journeys go to a panda as a keyboard or a screen reader does: by its name.

async function goTo(browser: Browser, screen: Screen, name: string): Promise<void> {
  await expect(screen.getByRole("button", new RegExp(`^${name}，`))).toHaveCount(1);
  await browser.evaluate((wanted) => {
    const link = [...document.querySelectorAll<HTMLElement>('[role="button"]')].find((one) => one.getAttribute("aria-label")?.startsWith(`${wanted}，`));
    link?.focus();
    return null;
  }, name);
  await browser.keyboard.press("Enter");
  await expect(screen.getByRole("heading", name)).toHaveCount(1);
}

async function chooseHeHua(app: App, browser: Browser, screen: Screen): Promise<void> {
  await app.open("/");
  await goTo(browser, screen, "和花");
  await screen.getByRole("button", "就是它").tap();
  await expect(screen.getByRole("tab", { name: "我的", selected: true })).toBeVisible();
}

test("a new fan picks a panda, and it is there the next time", async ({ app, screen, browser }) => {
  await app.open("/");
  await expect(screen.getByRole("heading", /挑一只/)).toBeVisible();
  await goTo(browser, screen, "萌兰");
  await screen.getByRole("button", "再看看").tap();
  await expect(screen.getByRole("heading", /挑一只/)).toBeVisible();
  await goTo(browser, screen, "和花");
  await screen.getByRole("button", "就是它").tap();
  await screen.getByRole("link", "到处走走").tap();
  await expect(screen.getByRole("link", /^账号和设置/)).toBeVisible();
  await screen.getByRole("button", "回去").tap();
  await expect(screen.getByRole("heading", "和花")).toHaveCount(1);

  await app.restart();
  await expect(screen.getByRole("tab", { name: "我的", selected: true })).toBeVisible();
  await expect(screen.getByRole("heading", "和花")).toHaveCount(1);
});

test("among everyone, a fan finds a panda by name and makes it theirs", async ({ app, screen, browser }) => {
  await chooseHeHua(app, browser, screen);
  await screen.getByRole("tab", "大家").tap();
  await screen.getByRole("button", "按名字找").tap();
  await screen.getByLabel("按名字找熊猫").fill("没有这只");
  await expect(screen.getByText("没有叫这个名字的")).toBeVisible();
  await screen.getByLabel("按名字找熊猫").fill("青宝");
  await browser.keyboard.press("Enter");
  await expect(screen.getByRole("heading", "青宝")).toHaveCount(1);
  await screen.getByRole("button", "选它做我的").tap();
  await expect(screen.getByRole("tab", { name: "我的", selected: true })).toBeVisible();
});

test("a panda without a picture is found by name and has its own page", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  await chooseHeHua(app, browser, screen);
  await screen.getByRole("tab", "大家").tap();
  await screen.getByRole("button", "按名字找").tap();
  await screen.getByLabel("按名字找熊猫").fill(panda.name);
  await screen.getByRole("link", panda.name).tap();
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
});

test("a link to a panda opens it on the hills", async ({ app, screen }) => {
  await app.open("/pandas/meng-lan");
  await expect(screen.getByRole("heading", "萌兰")).toHaveCount(1);
  await expect(screen.getByRole("button", "就是它")).toBeVisible();
});

test("the pandas can be seated by age, and by who the fan knows", async ({ app, screen, browser }) => {
  await chooseHeHua(app, browser, screen);
  await screen.getByRole("tab", "大家").tap();
  await screen.getByRole("button", "换个坐法").tap();
  await screen.getByRole("tab", "按年纪").tap();
  await expect(screen.getByRole("heading", /^\d{4} 年/)).toBeVisible();
  await screen.getByRole("button", "换个坐法").tap();
  await screen.getByRole("tab", "认识的").tap();
  await expect(screen.getByRole("heading", "还没认出谁")).toBeVisible();
});

test("a fan looks at a face, finds it among the others, and knows one panda", async ({ app, screen, browser }) => {
  await chooseHeHua(app, browser, screen);
  await screen.getByRole("tab", "认脸").tap();
  await screen.getByRole("button", "记住了").tap();
  await expect(screen.getByRole("heading", /在哪？$/)).toBeVisible();

  // The three pandas of this run sit on the front hills: feel over them until the right one answers.
  const { width, height } = (await browser.evaluate(() => ({ width: innerWidth, height: innerHeight }))) as { width: number; height: number };
  const found = screen.getByRole("button", "再来一只");
  await expect
    .poll(
      async () => {
        for (let y = height * 0.35; y < height * 0.86; y += 44) {
          for (let x = 30; x < width; x += 44) {
            if ((await found.count()) > 0) return true;
            await browser.mouse.move(x, y);
            await browser.mouse.down();
            await browser.mouse.up();
          }
        }
        return (await found.count()) > 0;
      },
      { timeout: 60_000 },
    )
    .toBe(true);
  await expect(screen.getByRole("button", "认识 1 只了")).toBeVisible();
});
