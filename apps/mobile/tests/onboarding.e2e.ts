import { expect } from "e2e";

import { fixture } from "./support/fixture.ts";
import { freshInstallTest as test } from "./support/test.ts";

const EVENTS = { method: "POST", url: /\/api\/v2\/(me\/)?events$/ };
/** Longer than the app's 2 s send delay, so an event that was going to go has gone. */
const SEND_WINDOW_MS = 4_000;

test("first launch asks about usage data over 探索; 不同意 keeps the app usable and sends nothing", async ({
  app,
  screen,
  browser,
}) => {
  const { panda } = fixture();
  const sent: string[] = [];
  await browser.route(EVENTS, async (route) => {
    sent.push(route.request.postData ?? "");
    await route.continue();
  });

  await app.open("/");
  await expect(screen.getByRole("heading", "欢迎来到吱熊猫")).toBeVisible();
  await expect(screen.getByRole("link", "《用户协议》")).toBeVisible();
  await expect(screen.getByRole("link", "《隐私政策》")).toBeVisible();
  await expect(screen.getByText("我们会记录哪些使用情况")).toBeVisible();

  await screen.getByRole("button", "不同意").tap();
  await expect(screen.getByRole("heading", "欢迎来到吱熊猫")).not.toBeVisible();
  await expect(screen.getByRole("heading", "探索")).toBeVisible();
  await expect(screen.getByText("明星熊猫")).toBeVisible();

  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("button", `关注${panda.name}`)).toBeVisible();
  await browser.reload();
  await expect(screen.getByRole("button", `关注${panda.name}`)).toBeVisible();
  await new Promise((resolve) => setTimeout(resolve, SEND_WINDOW_MS));
  expect(sent).toEqual([]);

  await app.open("/settings");
  await expect(screen.getByRole("switch", "帮助改进吱熊猫")).not.toBeChecked();
});

test("同意并继续 sends a panda page view, and 设置 can turn it off", async ({ app, screen, browser }) => {
  const { panda } = fixture();
  await app.open("/");
  await screen.getByRole("button", "同意并继续").tap();
  await expect(screen.getByRole("heading", "欢迎来到吱熊猫")).not.toBeVisible();

  const stored = browser.waitForResponse(
    (response) =>
      EVENTS.url.test(response.request.url) && (response.request.postData ?? "").includes('"name":"panda_view"'),
    { timeout: 20_000 },
  );
  await app.open(`/pandas/${panda.slug}`);
  await expect(screen.getByRole("button", `关注${panda.name}`)).toBeVisible();
  const response = await stored;
  expect(response.status).toBe(200);
  const batch = JSON.parse(response.request.postData ?? "{}") as {
    installId: string;
    events: { name: string; properties: Record<string, unknown> }[];
  };
  expect(batch.events.find((event) => event.name === "panda_view")?.properties).toEqual({
    slug: panda.slug,
    source: "link",
  });
  const result = await response.json<{ accepted: number; rejected: number }>();
  expect(result.rejected).toBe(0);
  expect(result.accepted).toBeGreaterThan(0);

  await app.open("/settings");
  const toggle = screen.getByRole("switch", "帮助改进吱熊猫");
  await expect(toggle).toBeChecked();
  await toggle.tap();
  await expect(toggle).not.toBeChecked();
  await browser.reload();
  await expect(screen.getByRole("switch", "帮助改进吱熊猫")).not.toBeChecked();
});

test("legacy /welcome deep link redirects cleanly to 探索", async ({ app, screen }) => {
  await app.open("/welcome");
  await screen.getByRole("button", "不同意").tap();
  await expect(screen.getByRole("heading", "探索")).toBeVisible();
});
