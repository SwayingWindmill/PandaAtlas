// Type and measure of the pages. `npm run design:tokens` writes them, and the colours from colors.ts, into
// src/global.css; tokens.test.ts fails when that is out of date.

export interface TextStyle {
  size: number;
  lineHeight: number;
}

/** Which face each is in: components/ui/text.tsx. */
export const TEXT = {
  /** The one title of a screen. */
  display: { size: 40, lineHeight: 46 },
  /** A name, a part of a page. */
  title: { size: 26, lineHeight: 32 },
  /** Something to press, or words that lead. */
  headline: { size: 20, lineHeight: 26 },
  body: { size: 17, lineHeight: 26 },
  /** Credits and dates. */
  footnote: { size: 15, lineHeight: 22 },
  /** Under a tab, on a small label. */
  label: { size: 13, lineHeight: 18 },
  "reading-lead": { size: 22, lineHeight: 33 },
  "reading-body": { size: 18, lineHeight: 31 },
} as const satisfies Record<string, TextStyle>;

/** The side margin of every page. */
export const GUTTER = 22;

/** Glow Sans, one file for each weight: the text, words that lead, and names and titles. */
export const FONT_FAMILY = { body: "GlowSmall", strong: "GlowText", display: "GlowName" } as const;
