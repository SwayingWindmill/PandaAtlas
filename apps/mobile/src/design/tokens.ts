// Type and measure of the pages. `npm run design:tokens` writes them, and the colours from colors.ts, into
// src/global.css; tokens.test.ts fails when that is out of date.

export interface TextStyle {
  size: number;
  lineHeight: number;
}

/** Which face each is in: components/ui/text.tsx. */
export const TEXT = {
  /** What a round of 认脸 came to, on black. */
  poster: { size: 54, lineHeight: 64 },
  /** The one title of a screen. */
  display: { size: 42, lineHeight: 50 },
  /** What a part of the page asks or says out loud. */
  heading: { size: 34, lineHeight: 42 },
  /** A sentence with a face in it. */
  telling: { size: 26, lineHeight: 44 },
  /** A number that counts. */
  figure: { size: 22, lineHeight: 30 },
  /** A name, a part of a page. */
  title: { size: 28, lineHeight: 35 },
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

/** Chiron GoRound, one file for each weight: the text, words that lead, and names and titles. */
export const FONT_FAMILY = { body: "RoundText", strong: "RoundStrong", display: "RoundName" } as const;
