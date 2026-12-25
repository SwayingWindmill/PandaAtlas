// Draws the favicon, the home-screen icons and the share image from the approved mark (public/brand/zhipanda-mark.svg).
// Run from apps/web after the mark or the display font changes: node scripts/build-brand-icons.mjs
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";

const publicDir = new URL("../public/", import.meta.url);
const asDataUrl = async (path, type) => `data:${type};base64,${(await readFile(new URL(path, publicDir))).toString("base64")}`;
const mark = await asDataUrl("brand/zhipanda-mark.svg", "image/svg+xml");
const font = await asDataUrl("fonts/zhipanda-display-cjk.woff2", "font/woff2");
const PINK = "#ff9c94";

const image = (size) => `<img src="${mark}" style="display:block;width:${size}px;height:${size}px">`;
const channel = process.env.PLAYWRIGHT_BROWSER_CHANNEL?.trim() || (process.platform === "win32" ? "msedge" : undefined);
const browser = await chromium.launch(channel ? { channel } : {});

async function draw({ width, height = width, ground, content }) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>
    @font-face { font-family: Display; src: url(${font}) }
    body { margin: 0; width: ${width}px; height: ${height}px; display: grid; place-items: center; overflow: hidden; background: ${ground ?? "transparent"} }
  </style>${content}`);
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ omitBackground: !ground });
  await page.close();
  return png;
}

// On pink the mark's ring melts into the ground. A maskable icon may lose everything outside the middle 80%.
const icons = [
  ["apple-touch-icon.png", 180, 0.92],
  ["icon-192.png", 192, 0.92],
  ["icon-512.png", 512, 0.92],
  ["icon-maskable-512.png", 512, 0.76],
];
for (const [name, width, span] of icons) {
  await writeFile(new URL(name, publicDir), await draw({ width, ground: PINK, content: image(width * span) }));
}

await writeFile(new URL("og-default.png", publicDir), await draw({
  width: 1200,
  height: 630,
  ground: PINK,
  content: `<div style="display:flex;align-items:center;gap:36px">${image(440)}<span style="font:150px/1 Display">吱熊猫</span></div>`,
}));

// An ICO file is a directory of images; every current browser reads PNG entries.
const sizes = [16, 32, 48];
const entries = await Promise.all(sizes.map((width) => draw({ width, content: image(width) })));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
entries.forEach((png, index) => {
  const at = 6 + 16 * index;
  header.writeUInt8(sizes[index], at);
  header.writeUInt8(sizes[index], at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(png.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += png.length;
});
await writeFile(new URL("favicon.ico", publicDir), Buffer.concat([header, ...entries]));

await browser.close();
