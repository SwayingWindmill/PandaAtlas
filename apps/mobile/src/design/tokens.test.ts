import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { applyCssBlock } from "./generate";
import { LOOKS } from "@/features/portraits/looks";

import { ON_PHOTO, PALETTE, PINK, contrastRatio } from "./colors";

describe("generated file", () => {
  it("global.css matches the tokens (run `npm run design:tokens -w @zhipanda/mobile`)", () => {
    const css = readFileSync(resolve(__dirname, "../global.css"), "utf8");
    expect(applyCssBlock(css)).toBe(css);
  });
});

describe.each(["light", "dark"] as const)("the colours when it is %s", (scheme) => {
  const { page, ground, ink, soft } = PALETTE[scheme];
  it.each([
    ["ink on the page", ink, page],
    ["ink on the ground", ink, ground],
    ["soft on the page", soft, page],
    ["soft on the ground", soft, ground],
    ["the page on ink", page, ink],
  ])("%s can be read", (_, text, behind) => {
    expect(contrastRatio(text, behind)).toBeGreaterThanOrEqual(4.5);
  });
});

it("black can be read on pink", () => {
  expect(contrastRatio(PINK.ink, PINK.flat)).toBeGreaterThanOrEqual(7);
});

it("white can be read on the colour of every photo", () => {
  const grounds = [ON_PHOTO.ground, ...Object.values(LOOKS).map(([, ground]) => ground)];
  expect(grounds.filter((ground) => contrastRatio(ON_PHOTO.ink, ground) < 7)).toEqual([]);
});
