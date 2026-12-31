// Renders the app icon, the Android adaptive icon layers, the splash mark and the web favicon from the
// brand mark (apps/web/public/brand/zhipanda-mark.svg). The mark keeps its colors on every ground.
// Run from apps/mobile: node scripts/app-icons.mjs
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dirOf = (relative) => fileURLToPath(new URL(relative, import.meta.url)) + path.sep;
const out = dirOf("../assets/images/");
const mark = fs.readFileSync(dirOf("../../web/public/brand/") + "zhipanda-mark.svg", "utf8");
// The ring around the face. On a pink ground it is the ground itself.
const RING = /<circle cx="100" cy="100" r="116"[^>]*>/;
const face = mark.replace(RING, "");
const PINK = "#ff9c94";
/** Android tints this layer in one color, so the white of the face has to be see-through. */
const outline = `<mask id="m"><rect x="-16" y="-16" width="232" height="232" fill="#000"/>${face
  .match(/<(?:path|circle)[^>]*>/g)
  .slice(1)
  .join("")
  .replace(/#fff/g, "#f0f")
  .replace(/#000/g, "#fff")
  .replace(/#f0f/g, "#000")}</mask><circle cx="100" cy="100" r="104" fill="none" stroke="#000" stroke-width="9"/><rect x="-16" y="-16" width="232" height="232" mask="url(#m)"/>`;
const themed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -16 232 232">${outline}</svg>`;
/** The notification icon is white on a dark bar, so here the black parts are the see-through ones. The ring closes the ears. */
const cutout = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 216 216"><mask id="m">${face
  .match(/<(?:path|circle)[^>]*>/g)
  .join("")}</mask><rect width="200" height="200" fill="#fff" mask="url(#m)"/><circle cx="100" cy="100" r="100" fill="none" stroke="#fff" stroke-width="12"/></svg>`;

/**
 * Each image: its canvas, the ground (none for a transparent layer), the drawing and the share of the
 * canvas width it spans. Android crops an adaptive layer to the middle 66 of 108, so its drawing stays
 * inside that circle.
 */
const images = {
  "icon.png": { size: 1024, ground: PINK, drawing: face, span: 0.96 },
  "android-icon-background.png": { size: 512, ground: PINK, drawing: "", span: 0 },
  "android-icon-foreground.png": { size: 512, ground: null, drawing: face, span: 0.6 },
  "android-icon-monochrome.png": { size: 512, ground: null, drawing: themed, span: 0.56 },
  "notification-icon.png": { size: 96, ground: null, drawing: cutout, span: 1 },
  "splash-icon.png": { size: 480, ground: null, drawing: mark, span: 1 },
  "favicon.png": { size: 48, ground: null, drawing: mark, span: 1 },
};

const channel = process.env.PLAYWRIGHT_BROWSER_CHANNEL?.trim() || (process.platform === "win32" ? "msedge" : undefined);
const browser = await chromium.launch(channel ? { channel } : {});
for (const [name, { size, ground, drawing, span }] of Object.entries(images)) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<html><body style="margin:0;height:${size}px;display:flex;align-items:center;justify-content:center;background:${ground ?? "transparent"}">${drawing.replace("<svg ", `<svg style="width:${span * 100}%" `)}</body></html>`,
  );
  await page.screenshot({ path: out + name, omitBackground: ground === null });
  await page.close();
}
await browser.close();
