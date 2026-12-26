// Store screenshots of five screens at the sizes App Store Connect and Google Play ask for.
// It drives the app's web build with production's public data, the same build the verify skill's preview uses:
//   node apps/mobile/scripts/preview-production.mjs          (in another terminal, until http://localhost:8796 answers)
//   npm run store:screenshots -w @zhipanda/mobile [-- --panda <slug> --venue <slug> --only <device>]
// Output: apps/mobile/store-screenshots/<device>/<nn>-<screen>.png (git-ignored).
// It is the web rendering: no iOS status bar, and native-only parts (maps, share sheets) look as they do on the web.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { chromium } from "playwright-core";

const { values: flags } = parseArgs({
  options: {
    base: { type: "string", default: "http://localhost:8796" },
    panda: { type: "string", default: "和花" },
    venue: { type: "string", default: "chengdu-research-base" },
    only: { type: "string" },
  },
});

// Logical size × scale = the pixel size each store accepts.
const DEVICES = {
  "iphone-6.9": { width: 440, height: 956, scale: 3 }, // 1320 × 2868
  "iphone-6.5": { width: 414, height: 896, scale: 3 }, // 1242 × 2688
  "ipad-13": { width: 1032, height: 1376, scale: 2 }, // 2064 × 2752
  "android-phone": { width: 360, height: 640, scale: 3 }, // 1080 × 1920
};

/** The hills are drawn, so it goes there as a fan does. */
const tap = (role, name) => (page) => page.getByRole(role, { name }).first().click();
const SCREENS = [
  { name: "mine" },
  { name: "everyone", go: tap("tab", "大家") },
  { name: "faces", go: tap("tab", "认脸") },
  { name: "story", route: "/", go: async (page) => { await page.mouse.move(180, 300); await page.mouse.wheel(0, 700); } },
  { name: "place", route: `/institutions/${flags.venue}` },
];

/** 17:20 in Chengdu: the light the hills look best in, and the same for every size. */
const HOUR = "2026-10-20T09:20:00Z";
const outRoot = path.resolve(import.meta.dirname, "../store-screenshots");

async function reachable(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(10_000) })).ok;
  } catch {
    return false;
  }
}

if (!(await reachable(flags.base))) {
  console.error(`[store-screenshots] ${flags.base} does not answer. Start node apps/mobile/scripts/preview-production.mjs first.`);
  process.exit(1);
}

const devices = Object.entries(DEVICES).filter(([name]) => !flags.only || name === flags.only);
if (devices.length === 0) {
  console.error(`[store-screenshots] --only must be one of ${Object.keys(DEVICES).join(", ")}`);
  process.exit(1);
}

const channel =
  process.env.PLAYWRIGHT_BROWSER_CHANNEL?.trim() ||
  (process.platform === "win32" ? "msedge" : undefined);
const browser = await chromium.launch(channel ? { channel } : {});
let count = 0;
try {
  for (const [device, size] of devices) {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: size.scale,
      isMobile: device !== "ipad-13",
      hasTouch: true,
      locale: "zh-CN",
      timezoneId: "Asia/Shanghai",
    });
    await context.addInitScript(() => localStorage.setItem("analytics.consent", "declined"));
    const page = await context.newPage();
    await page.clock.setSystemTime(new Date(HOUR));
    const dir = path.join(outRoot, device);
    fs.mkdirSync(dir, { recursive: true });
    await page.goto(flags.base, { timeout: 120_000 });
    await page.getByRole("button", { name: new RegExp(`^${flags.panda}，`) }).focus({ timeout: 60_000 });
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "就是它" }).click();
    for (const [index, { name, route, go }] of SCREENS.entries()) {
      if (route) await page.goto(new URL(route, flags.base).toString());
      await page.waitForTimeout(route ? 6000 : 2000);
      await go?.(page);
      // Everyone needs a moment to sit down.
      await page.waitForTimeout(2500);
      const file = path.join(dir, `${String(index + 1).padStart(2, "0")}-${name}.png`);
      await page.screenshot({ path: file });
      count += 1;
      console.log(`[store-screenshots] ${path.relative(outRoot, file)}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(`[store-screenshots] ${count} screenshots in ${outRoot}`);
