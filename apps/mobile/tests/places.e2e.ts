import type { Browser } from "@e2e-dev/web";
import { type Screen, expect } from "e2e";

import { fixture, todayLabel } from "./support/fixture.ts";
import { signIn, testEmail } from "./support/session.ts";
import { test } from "./support/test.ts";

/** The list leads back to the map, where the card of the place leads to its page. */
async function openFromList(screen: Screen, facility: string): Promise<void> {
  await screen.getByRole("button", "排成一列").tap();
  await screen.getByRole("button", new RegExp(`^${facility}，`)).tap();
  await screen.getByRole("link", new RegExp(`^${facility}，`)).tap();
}

test("the map shows the homes, who has moved, and the hours to come", async ({ app, screen, browser }) => {
  const { zoo } = fixture();
  await app.open("/places");
  await expect(screen.getByRole("heading", "熊猫在哪里")).toBeVisible();
  await expect(screen.getByText(/^\d+ 只里，\d+ 只大概在/)).toBeVisible();
  await screen.getByRole("slider", "往后看几个小时").tap();
  await expect(screen.getByText(/^\d+ 只里，\d+ 只那时大概在/)).toBeVisible();
  await screen.getByRole("button", /回到现在$/).tap();
  await expect(screen.getByText(/^\d+ 只里，\d+ 只大概在/)).toBeVisible();
  await screen.getByRole("radio", "谁搬家了").tap();
  await expect(screen.getByText(/只搬了家。$/)).toBeVisible();
  await screen.getByRole("radio", "它们的家").tap();

  await screen.getByRole("button", "排成一列").tap();
  const home = screen.getByRole("button", new RegExp(`^${zoo.facility}，`));
  await expect(home).toBeVisible();
  await screen.getByRole("radio", "国外").tap();
  await expect(home).toHaveCount(0);
  await screen.getByRole("button", "回到地图").tap();
  await openFromList(screen, zoo.facility);
  await expect(screen.getByRole("heading", /^\d+ 只住在这里$/)).toBeVisible();
  expect(new URL(await browser.url()).searchParams.get("site")).toBeTruthy();
});

test("a zoo's page says who lives there, and can be followed", async ({ app, screen, browser }) => {
  const { panda, zoo } = fixture();
  await signIn(app, screen, testEmail("follow-place"));
  await app.open(`/institutions/${zoo.slug}`);
  await expect(screen.getByRole("heading", new RegExp(zoo.name.slice(0, 5)))).toBeVisible();
  await expect(screen.getByRole("heading", /^\d+ 只住在这里$/)).toBeVisible();
  await screen.getByRole("button", /^关注.*的消息$/).tap();
  await expect(screen.getByRole("button", /^不再关注/)).toBeVisible();
  await browser.reload();
  await expect(screen.getByRole("button", /^不再关注/)).toBeVisible();

  await screen.getByRole("link", new RegExp(`^${panda.name}`)).tap();
  await expect(screen.getByRole("heading", panda.name)).toBeVisible();
});

test("an outing of yesterday is written down with who was seen, and taken out again", async ({ app, screen }) => {
  const { panda, zoo } = fixture();
  await app.open(`/institutions/${zoo.slug}`);
  await screen.getByRole("button", "补记以前去的").tap();
  await screen.getByRole("button", "早一天").tap();
  await expect(screen.getByRole("button", "晚一天")).toBeVisible();
  await screen.getByRole("checkbox", panda.name).tap();
  await expect(screen.getByRole("checkbox", { name: panda.name, checked: true })).toBeVisible();
  await screen.getByLabel("想记的话").fill("在月亮产房看到吃竹笋");
  await screen.getByRole("button", "记下来").tap();
  await expect(screen.getByText(new RegExp(`见到了${panda.name}。$`))).toBeVisible();

  await screen.getByRole("button", "我去过的地方").tap();
  await expect(screen.getByText("在月亮产房看到吃竹笋", { exact: false, visible: true })).toBeVisible();
  await expect(screen.getByRole("link", panda.name)).toBeVisible();
  await screen.getByRole("button", /^删掉.*的记录$/).tap();
  await screen.getByRole("button", "真的删掉").tap();
  await expect(screen.getByText("还没有。", { exact: false })).toBeVisible();
});

test("a press on the ticket keeps today, and then asks who was seen", async ({ app, screen }) => {
  const { panda, zoo } = fixture();
  await app.open(`/institutions/${zoo.slug}`);
  await screen.getByRole("button", /，今天去过了$/).tap();
  await expect(screen.getByRole("link", "我去过的地方")).toBeVisible();
  await screen.getByRole("link", /，记下见到了谁$/).tap();
  await screen.getByRole("checkbox", panda.name).tap();
  await screen.getByRole("button", "记下来").tap();
  await screen.getByRole("button", "我去过的地方").tap();
  // The same day once, now with whom the fan met.
  await expect(screen.getByRole("button", /^删掉.*的记录$/)).toHaveCount(1);
  await expect(screen.getByRole("link", panda.name)).toBeVisible();
});

/** Expo's picker clicks a file input it makes; hand it two drawn pictures instead of a file dialog. */
async function pickTwoPictures(browser: Browser): Promise<void> {
  await browser.addInitScript(() => {
    const dispatch = HTMLInputElement.prototype.dispatchEvent;
    HTMLInputElement.prototype.dispatchEvent = function patched(event: Event) {
      if (this.type !== "file" || event.type !== "click") return dispatch.call(this, event);
      const transfer = new DataTransfer();
      for (const [index, color] of ["#2F6F35", "#0A6CDB"].entries()) {
        const canvas = Object.assign(document.createElement("canvas"), { width: 120, height: 120 });
        const context = canvas.getContext("2d")!;
        context.fillStyle = color;
        context.fillRect(0, 0, 120, 120);
        const bytes = Uint8Array.from(atob(canvas.toDataURL("image/png").split(",")[1]!), (char) => char.charCodeAt(0));
        transfer.items.add(new File([bytes], `panda-${index + 1}.png`, { type: "image/png" }));
      }
      Object.defineProperty(this, "files", { configurable: true, value: transfer.files });
      setTimeout(() => dispatch.call(this, new Event("change", { bubbles: true })), 0);
      return true;
    };
  });
}

test("photos of an outing stay on the phone, and go with it", async ({ app, screen, browser }) => {
  const { zoo } = fixture();
  await pickTwoPictures(browser);
  await signIn(app, screen, testEmail("photos"));
  await app.open(`/institutions/${zoo.slug}/checkin`);
  await screen.getByRole("button", /^放几张照片/).tap();
  await screen.getByRole("button", "拿掉第 2 张照片").tap();
  await expect(screen.getByRole("button", "拿掉第 2 张照片")).toHaveCount(0);
  await screen.getByRole("button", /^放几张照片/).tap();
  await expect(screen.getByRole("button", "拿掉第 3 张照片")).toBeVisible();
  await screen.getByRole("button", "记下来").tap();
  await expect(screen.getByText(new RegExp(`^${todayLabel()}，你去了`))).toBeVisible();

  await app.restart();
  await app.open("/visits");
  await expect(screen.getByRole("image", "那天的第 3 张照片")).toBeVisible();
  await screen.getByRole("button", /^删掉.*的记录$/).tap();
  await screen.getByRole("button", "真的删掉").tap();
  await expect(screen.getByText("还没有。", { exact: false })).toBeVisible();
  const left = await browser.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("visit-photos:v1") ?? "{}") as object).length);
  expect(left).toBe(0);
});

test("an outing just written down is there, even when the list cannot be read again", async ({ app, screen, browser }) => {
  const { zoo } = fixture();
  await signIn(app, screen, testEmail("kept"));
  // The list is read once while it is still empty.
  await app.open("/visits");
  await expect(screen.getByText("还没有。", { exact: false })).toBeVisible();
  await screen.getByRole("button", "去看看熊猫都住哪").tap();
  await openFromList(screen, zoo.facility);
  await screen.getByRole("button", "补记以前去的").tap();
  await browser.route("**/api/v2/me/checkins", (route) => (route.request.method === "GET" ? route.abort() : route.continue()));
  await screen.getByRole("button", "记下来").tap();
  await screen.getByRole("button", "我去过的地方").tap();
  await expect(screen.getByRole("button", /^删掉.*的记录$/)).toBeVisible();
  await expect(screen.getByText("刚才没读到新的，这里可能不是最新的。")).toBeVisible();
  await screen.getByRole("button", /^删掉.*的记录$/).tap();
  await screen.getByRole("button", "真的删掉").tap();
  await expect(screen.getByRole("button", /^删掉.*的记录$/)).toHaveCount(0);
});
