import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { applyCssBlock } from "./generate";
import { PALETTE, contrastRatio } from "./colors";

describe("generated file", () => {
  it("global.css matches the tokens (run `npm run design:tokens -w @zhipanda/mobile`)", () => {
    const css = readFileSync(resolve(__dirname, "../global.css"), "utf8");
    expect(applyCssBlock(css)).toBe(css);
  });
});

describe.each(["light", "dark"] as const)("the colours when it is %s", (scheme) => {
  const { page, ground, ink, soft, stage, onStage, softOnStage } = PALETTE[scheme];
  it.each([
    ["ink on the page", ink, page],
    ["ink on the ground", ink, ground],
    ["soft on the page", soft, page],
    ["soft on the ground", soft, ground],
    ["white on the stage", onStage, stage],
    ["soft on the stage", softOnStage, stage],
    ["the page on a button", page, ink],
  ])("%s can be read", (_, text, behind) => {
    expect(contrastRatio(text, behind)).toBeGreaterThanOrEqual(4.5);
  });
});
