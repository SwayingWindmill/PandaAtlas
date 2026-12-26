import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { applyCssBlock } from "./generate";
import { contrastRatio, groundAt } from "./ground";
import { CHENGDU } from "./sun";

describe("generated file", () => {
  it("global.css matches the tokens (run `npm run design:tokens -w @zhipanda/mobile`)", () => {
    const css = readFileSync(resolve(__dirname, "../global.css"), "utf8");
    expect(applyCssBlock(css)).toBe(css);
  });
});

describe("the ground of a page", () => {
  const QUARTERS = Array.from({ length: 96 }, (_, quarter) => quarter * 15 * 60_000);
  it.each([
    ["midsummer in Chengdu", Date.UTC(2026, 5, 21), CHENGDU],
    ["midwinter in Chengdu", Date.UTC(2026, 11, 21), CHENGDU],
    ["midsummer in Berlin", Date.UTC(2026, 5, 21), { lat: 52.5, lng: 13.3 }],
    ["midwinter in Adelaide", Date.UTC(2026, 5, 21), { lat: -34.9, lng: 138.6 }],
  ])("can be read at any time of a day at %s", (_, day, spot) => {
    for (const at of QUARTERS) {
      const { tones, ink, soft } = groundAt(day + at, spot);
      expect(contrastRatio(ink, tones[0])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(soft, tones[0])).toBeGreaterThanOrEqual(4.5);
      for (const tone of tones) expect(contrastRatio(ink, tone)).toBeGreaterThanOrEqual(4);
    }
  });
});
