/**
 * 吱熊猫 design tokens: the single source of truth for the app's colors, type, spacing, radii,
 * sizes and motion.
 *
 * Three layers:
 *   1. `primitive`  raw values (palettes, the 4pt scale, durations, curves). Nothing on a screen
 *                   should point here directly.
 *   2. `semantic`   roles a screen asks for (label, tint, inset, enter). Values are references to
 *                   primitives, never raw literals.
 *   3. `component`  sizes and parts owned by one component (button height, chip avatar).
 *
 * `npm run design:tokens -w @zhipanda/mobile` writes the generated block in `src/global.css` from
 * this file; `src/lib/theme.ts` and the motion helpers import it directly. `src/design/tokens.test.ts`
 * fails when the block is out of date. The judgment behind it is in docs/design/zhipanda-design-system.md.
 *
 * This file has no imports so Node can run the generator on it with type stripping alone.
 */

// ---------------------------------------------------------------------------------------------
// 1. Primitives
// ---------------------------------------------------------------------------------------------

/** Black or white at an alpha, the only translucent colors the app uses. */
function alpha(base: "black" | "white", a: number) {
  return base === "black" ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
}

const palette = {
  /** iOS system neutrals (light and dark grouped backgrounds, labels, fills, separators). */
  gray: {
    white: "#FFFFFF",
    25: "#ECEEEF", // card (light): the mist grey the website uses
    50: "#F2F2F7", // systemGroupedBackground
    100: "#E0E3E5", // fill (light)
    150: "#D1D1D6", // systemGray4, pressed
    200: "#C6C6C8", // opaqueSeparator
    250: "#C4C4C7", // tertiaryLabel, opaque
    300: "#AEAEB2", // tertiaryLabel (light, v2.15)
    350: "#A1A1A6", // secondaryLabel (dark, v2.15)
    500: "#636366", // secondaryLabel (light), AA on white and grouped
    550: "#5F6468", // secondaryLabel (light): AA on white and on mist
    600: "#5B5B60", // tertiaryLabel (dark), opaque
    700: "#3A3A3C", // systemGray4 dark, pressed (dark), photo placeholder
    750: "#38383A", // opaqueSeparator (dark)
    800: "#2C2C2E", // systemFill (dark)
    900: "#1C1C1E", // secondarySystemGroupedBackground (dark)
    925: "#151517", // card (dark, v2.15)
    black: "#000000",
  },
  /** Black, as on the website: text, filled buttons, everything a fan can press. */
  ink: { 950: "#000000" },
  /** The pink a cub is born with, and the one color of the brand. Never text on white (2.1:1). */
  pink: { 50: "#FFF1EF", 100: "#FFDDD9", 400: "#FF9C94", 950: "#3A1F1C" },
  red: { light: "#CE2C31", dark: "#FF6961" },
  orange: { light: "#B25000", dark: "#FF9F0A" },
  /** The map's base: pale water and grey land, so the white pins stand out. */
  map: {
    waterLight: "#FAFBFB",
    landLight: "#DDE2E5",
    waterDark: "#000000",
    landDark: "#1F1F22",
    wildLight: "#D3E8C9", // a wild panda area: a soft green under the labels
    wildDark: "#1E3A26",
    wildInkLight: "#2F6F35", // its name and glyph: AA on the land and on the green
    wildInkDark: "#8FD18A",
  },
} as const;

/** The 4pt spacing scale. Keys follow Tailwind's numbering, so `p-4` is 16. */
const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;

/** sm–xl are the React Native Reusables scale; `field` and up are only reached through the roles below. */
const radius = { xs: 4, sm: 8, md: 10, lg: 12, field: 14, xl: 16, "2xl": 20, "3xl": 24, full: 999 } as const;

const duration = { instant: 100, press: 120, quick: 200, base: 280, slow: 480 } as const;

/** Cubic-bezier control points. */
const easing = {
  /** Strong ease-out: fast start, gentle settle. UI motion never eases in. */
  out: [0.23, 1, 0.32, 1],
  /** On-screen movement from one place to another. */
  inOut: [0.77, 0, 0.175, 1],
  /** 竹 bamboo: a stalk that bends past its mark by ~3% and settles. Transforms only. */
  bamboo: [0.3, 1.15, 0.5, 1],
} as const;

/** Spring configs for Reanimated (`withSpring`). */
const spring = {
  /** 竹 bamboo: damping ratio ≈0.84, settles in ~0.5s with one small overshoot. */
  bamboo: { mass: 1, stiffness: 170, damping: 22 },
  /** Critically damped: follows a finger without bounce. */
  snappy: { mass: 1, stiffness: 400, damping: 40 },
} as const;

/**
 * `display` is Chiron GoRound at its heaviest, the website's heading font, bundled in assets/fonts with
 * the common Chinese characters. It sets titles, names and figures; everything else is in the system
 * face, which is never set on native Text. No style sets letter spacing: CJK is never tracked.
 */
const fontFamily = {
  system: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", system-ui, sans-serif',
  display: "ZhipandaDisplay",
} as const;

/** The display font has one weight, so a style in it stays at regular: Android would thicken it again. */
const fontWeight = { regular: "400", semibold: "600", bold: "700" } as const;

export const primitive = { palette, space, radius, duration, easing, spring, fontFamily, fontWeight } as const;

// ---------------------------------------------------------------------------------------------
// 2. Semantic tokens
// ---------------------------------------------------------------------------------------------

/**
 * Color roles, both appearances. Keys are what screens read through `useIOSColors()`.
 * Every value is a primitive, or black/white at an alpha.
 */
const colorLight = {
  groupedBackground: palette.gray.white,
  background: palette.gray.white,
  card: palette.gray[25],
  label: palette.ink[950],
  secondaryLabel: palette.gray[550],
  tertiaryLabel: palette.gray[300],
  separator: palette.gray[150],
  tint: palette.ink[950],
  graphic: palette.ink[950],
  pink: palette.pink[400],
  button: palette.ink[950],
  buttonLabel: palette.gray.white,
  highlightSoft: palette.gray[100],
  destructive: palette.red.light,
  warning: palette.orange.light,
  fill: palette.gray[100],
  pressed: palette.gray[150],
  switchKnob: palette.gray.white,
  onMedia: palette.gray.white,
  mediaPlaceholder: palette.gray[700],
  photoStroke: alpha("black", 0.1),
  glassFallback: alpha("black", 0.38),
  barMaterial: alpha("white", 0.86),
  capsuleMaterial: alpha("white", 0.94),
  mapWater: palette.map.waterLight,
  mapLand: palette.map.landLight,
  mapWild: palette.map.wildLight,
  mapWildInk: palette.map.wildInkLight,
} as const;
export type ColorRole = keyof typeof colorLight;

const colorDark: Record<ColorRole, string> = {
  groupedBackground: palette.gray.black,
  background: palette.gray.black,
  card: palette.gray[925],
  label: palette.gray.white,
  secondaryLabel: palette.gray[350],
  tertiaryLabel: palette.gray[600],
  separator: palette.gray[750],
  tint: palette.gray.white,
  graphic: palette.gray.white,
  pink: palette.pink[400],
  button: palette.gray.white,
  buttonLabel: palette.gray.black,
  highlightSoft: palette.gray[800],
  destructive: palette.red.dark,
  warning: palette.orange.dark,
  fill: palette.gray[800],
  pressed: palette.gray[700],
  switchKnob: palette.gray.white,
  onMedia: palette.gray.white,
  mediaPlaceholder: palette.gray[700],
  photoStroke: alpha("white", 0.1),
  glassFallback: alpha("black", 0.38),
  barMaterial: "rgba(21,21,23,0.86)", // card (dark) at 86%
  capsuleMaterial: "rgba(21,21,23,0.94)", // card (dark) at 94%
  mapWater: palette.map.waterDark,
  mapLand: palette.map.landDark,
  mapWild: palette.map.wildDark,
  mapWildInk: palette.map.wildInkDark,
};

/** What each color role is for. Shown on /dev/design-system. */
export const colorRoleNotes: Record<ColorRole, string> = {
  groupedBackground: "The page: systemGroupedBackground.",
  background: "An article column: systemBackground.",
  card: "Inset groups, cards, stat tiles: secondarySystemGroupedBackground.",
  label: "Primary text.",
  secondaryLabel: "Footnotes, the line under a row, icons, the date.",
  tertiaryLabel: "The disclosure chevron and placeholder glyphs. Not body text.",
  separator: "Inset hairline row dividers.",
  tint: "What a fan can press or has chosen: a link, an action row, the selected tab, the focus ring.",
  graphic: "Strokes and fills that carry a value: rings, timeline nodes, bars, dots.",
  pink: "The brand pink: the logo, 我的熊猫, 认脸, birthdays, and what is new or happening now. A ground or a ring; text only on black.",
  button: "The ground of the one filled button: black in light mode, white in dark.",
  buttonLabel: "The label on a filled button or on a graphic fill.",
  highlightSoft: "The ground of a chosen chip or a quiet capsule button, with `tint` text on it.",
  destructive: "Delete and remove.",
  warning: "A caution line (closed today, unconfirmed).",
  fill: "Secondary buttons, search field, toggles.",
  pressed: "A pressed row or control.",
  switchKnob: "The thumb of a switch: white in both appearances, as iOS draws it.",
  onMedia: "Text and glyphs over a photograph, always over a scrim.",
  mediaPlaceholder: "The dark ground a story card shows while its photo loads.",
  photoStroke: "The 1px inside edge on a rounded photograph.",
  glassFallback: "The translucent disc behind a toolbar glyph where Liquid Glass is unavailable.",
  barMaterial: "The web tab bar, under a backdrop blur.",
  capsuleMaterial: "Android's floating tab capsule, which has no blur.",
  mapWater: "The sea on the panda map.",
  mapLand: "Land on the panda map. Labels on it take a halo in this color.",
  mapWild: "A wild panda area on the map (a sketch of where a local population lives).",
  mapWildInk: "The name and glyph of a wild area, and its selected outline.",
};

/** The bottom scrim over a photograph: black, clear at the top to 72% at the bottom. */
const scrim = {
  color: palette.gray.black,
  stops: [
    { offset: 0, opacity: 0 },
    { offset: 0.45, opacity: 0.32 },
    { offset: 1, opacity: 0.72 },
  ],
} as const;

export interface TextStyle {
  size: number;
  lineHeight: number;
  weight: (typeof fontWeight)[keyof typeof fontWeight];
  /** `display` for titles, names and figures. Default: the system text face. */
  family?: "display";
  /** Letter spacing in px. 0 everywhere: SF tracks itself by size, and CJK text is never tracked. */
  tracking: number;
  /** What the style is for, and where it must not go. */
  use: string;
}

/**
 * The text styles, named by purpose (iOS text styles). Each binds size, line height, weight and
 * tracking; a screen picks a style, never a size. Line heights are opened up so Chinese doesn't clip.
 */
const text = {
  hero: {
    size: 56, lineHeight: 64, weight: fontWeight.regular, tracking: 0, family: "display",
    use: "The fan's own panda on 我的熊猫: its name, and nothing else.",
  },
  display: {
    size: 34, lineHeight: 41, weight: fontWeight.regular, tracking: 0, family: "display",
    use: "The one title on a screen: a tab root, a panda's or an institution's name, the featured story.",
  },
  title: {
    size: 22, lineHeight: 28, weight: fontWeight.regular, tracking: 0, family: "display",
    use: "A section, a card title, a resident's name on a tile, a stat value (with tabular figures).",
  },
  stat: {
    size: 22, lineHeight: 28, weight: fontWeight.regular, tracking: 0, family: "display",
    use: "A value in a stat tile or a week card: a count, an age, a day number.",
  },
  figure: {
    size: 34, lineHeight: 41, weight: fontWeight.regular, tracking: 0, family: "display",
    use: "The one number a card is about: a countdown, an age, a total. Never a sentence.",
  },
  headline: {
    size: 17, lineHeight: 24, weight: fontWeight.semibold, tracking: 0,
    use: "A name or label that leads a row or chip; emphasis at body size.",
  },
  body: {
    size: 17, lineHeight: 26, weight: fontWeight.regular, tracking: 0,
    use: "Sentences, row titles, buttons.",
  },
  subheadline: {
    size: 15, lineHeight: 22, weight: fontWeight.regular, tracking: 0,
    use: "A second line in a dense row or a chip's relation, when footnote is too small to read in Chinese.",
  },
  footnote: {
    size: 13, lineHeight: 18, weight: fontWeight.regular, tracking: 0,
    use: "Group headers, captions, credits, stat labels, the date. The smallest text in the app.",
  },
} as const satisfies Record<string, TextStyle>;

export type TextStyleName = keyof typeof text;

/** The 科普 reading column: articles, terms, face guides. A formal set, used only there. */
const reading = {
  "reading-title": {
    size: 28, lineHeight: 36, weight: fontWeight.regular, tracking: 0, family: "display",
    use: "An article's title at the top of the column.",
  },
  "reading-heading": {
    size: 22, lineHeight: 30, weight: fontWeight.regular, tracking: 0, family: "display",
    use: "A section inside an article.",
  },
  "reading-lead": {
    size: 17, lineHeight: 28, weight: fontWeight.regular, tracking: 0,
    use: "The dek under the title, in the secondary label.",
  },
  "reading-body": {
    size: 17, lineHeight: 28, weight: fontWeight.regular, tracking: 0,
    use: "Running text in an article. Line height 1.65 for long Chinese reading.",
  },
  "reading-caption": {
    size: 13, lineHeight: 20, weight: fontWeight.regular, tracking: 0,
    use: "A photo caption or a reference under the column.",
  },
} as const satisfies Record<string, TextStyle>;

export type ReadingStyleName = keyof typeof reading;

/** Spacing roles on the 4pt scale. */
const spacing = {
  hairGap: { value: space[1], use: "Between an icon and its label, a value and its unit." },
  stackTight: { value: space[2], use: "Between lines that belong together (title and footnote)." },
  row: { value: space[3], use: "A row's vertical padding; the gap between tiles in a grid or scroller." },
  gutter: { value: space[5], use: "The page's side margin: the column's edge on every screen (v4 mockups)." },
  inset: { value: space[4], use: "A card's and a grouped row's padding." },
  stack: { value: space[5], use: "Between blocks inside a section." },
  sectionTight: { value: space[6], use: "Between a section header and the previous group on a dense screen." },
  section: { value: space[8], use: "Between sections on a page." },
  page: { value: space[10], use: "Above the first section under a hero, and the bottom clearance." },
} as const;

/** Radius roles. Nested shapes are concentric: inner = outer − padding (see `concentric`). */
const radii = {
  card: { value: radius["3xl"], use: "The featured 今天 story card and the week hero." },
  tile: { value: radius.xl, use: "Photos: story cards in the scroller, explore cards, resident tiles, 图鉴 grid tiles, quiz photos." },
  control: { value: radius.lg, use: "Search field, segmented control, small photo in a row." },
  group: { value: radius["2xl"], use: "Grey surfaces: inset grouped lists, stat tiles and cards on the page (v4 mockups)." },
  pill: { value: radius.full, use: "Buttons, capsules and chips. Height / 2 in practice." },
} as const;

/** Motion roles. Each pairs a duration with a curve, so a screen asks for a role, not numbers. */
const motion = {
  press: { duration: duration.press, easing: "out", use: "Cards and tiles scale to 0.97 while pressed." },
  enter: {
    // 280, not 480: it plays on every page open, and UI that repeats that often stays under 300ms.
    duration: duration.base, easing: "bamboo",
    use: "A page's content arrives once its data is in: fade and an 8pt rise on the bamboo curve.",
  },
  exit: { duration: duration.quick, easing: "out", use: "Something leaves: shorter than it came, no overshoot." },
  move: { duration: duration.base, easing: "inOut", use: "Something already on screen changes place." },
  hero: {
    duration: duration.slow, easing: "bamboo", spring: "bamboo",
    use: "A photo or card growing into place (a reveal, a zoom-in). The signature moment.",
  },
} as const;

export const semantic = {
  color: { light: colorLight, dark: colorDark },
  scrim,
  text,
  reading,
  spacing,
  radius: radii,
  motion,
} as const;

// ---------------------------------------------------------------------------------------------
// 3. Component tokens
// ---------------------------------------------------------------------------------------------

export const component = {
  /** Every tappable thing is at least this tall and wide (Apple HIG). */
  hitTarget: 44,
  button: { height: 48, paddingX: space[6], radius: radius.full },
  listRow: { minHeight: 44, paddingX: space[4], paddingY: space[3], iconInset: 50 },
  searchField: { height: 44, radius: radius.field },
  glassButton: { size: 44 },
  familyChip: { height: 52, padding: space[1], avatar: 44 },
  /** 设置 rows: the bare glyph centred in a slot, so labels line up. No tile behind it. */
  settingsGlyph: { size: 30, icon: 18, inset: space[4] + 30 + space[3] },
  /** A segmented control: a 36pt pill track with the selected pill inset 3pt; each segment's hit area is the full 44pt. */
  segmented: { height: 36, padding: 3, hit: 44 },
  /** The switch drawn in a SwitchRow: the iOS 51×31 track and 27pt knob. The whole row is the control. */
  switchTrack: { width: 51, height: 31, knob: 27 },
  /** Icons follow the text they sit beside, like SF Symbols. */
  icon: { footnote: 15, subhead: 18, body: 22, title3: 24, chevron: 17 },
  /** The web tab bar (native tabs draw their own). */
  tabBar: { icon: 25, iconStroke: 1.9, label: 10, labelLine: 14, webHeight: 54 },
  /**
   * Android's floating tab bar: a 64pt capsule 16pt in from the sides and 8pt above the navigation
   * bar, the selected glyph in a 56×32 pill, an 11pt label 2pt under it.
   */
  capsuleBar: {
    height: 64,
    inset: space[4],
    gap: space[2],
    pill: { width: 56, height: 32 },
    label: 11,
    labelLine: 14,
    labelGap: 2,
    shadow: "0 4px 16px rgba(0, 0, 0, 0.12)",
  },
  iconStroke: { regular: 1.75, bold: 2 },
  press: { scale: 0.97, reducedOpacity: 0.85 },
  enter: { rise: space[2] },
  /** A filter or choice chip: 32pt tall, inside a 44pt hit area. */
  chip: { height: 32, paddingX: space[3] },
  /** A progress ring: the track and the arc share one stroke; the value sits in the middle. */
  progressRing: { size: 64, stroke: 6, small: 44, smallStroke: 4, large: 120, largeStroke: 12 },
  /** A timeline: a 2pt rail, 10pt dots, the newest one ringed in the tint. */
  timeline: { rail: 2, dot: 10, column: 20 },
  /** A stepper's numbered disc. */
  stepper: { disc: 24 },
  /** The hollow dot beside a fact still being verified. */
  statusDot: 8,
  /** A time band's track and its "now" marker. */
  timeBand: { track: 8, marker: 14 },
  /** The ordinary share card's image: sizes that are not text styles because the card is a picture. */
  shareCard: {
    /** The band that stands in for a missing cover photo. */
    coverlessBand: 132,
    /** The name's first character in that band. */
    monogram: { size: 64, lineHeight: 72 },
    /** The display title of a name too long for two lines at display size. */
    longName: { size: 28, lineHeight: 34 },
    qr: 72,
  },
  /**
   * 生日卡: a saved image, so it keeps one look in light and dark. Drawn on a 360×480 artboard and scaled
   * to its width; ink, white and pink come from the palette, these are the few extra stops it needs.
   */
  birthdayCard: {
    artboard: { width: 360, height: 480 },
    radius: 28,
    /** The QR code's side in artboard units, quiet zone included; it scales with the card like the type. */
    qr: 80,
    rule: alpha("white", 0.25),
    /** B 奖章's radial background: lit centre to deep edge around ink 950. */
    medalLight: "#26262A",
    medalDeep: "#000000",
    /** The shaded side of the silver age medal. */
    badgeShade: "#8E8E93",
  },
  /** Floating map pills, stacked button rail and bottom sheet elevation. */
  mapFloat: {
    shadow: "0 1px 2px rgba(0, 0, 0, 0.1), 0 4px 14px rgba(0, 0, 0, 0.1)",
    sheetShadow: "0 -2px 16px rgba(0, 0, 0, 0.08)",
  },
} as const;

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** The concentric rule: a shape inside another takes the outer radius minus the padding. */
export function concentric(outer: number, padding: number) {
  return Math.max(outer - padding, 0);
}

export const tokens = { primitive, semantic, component } as const;

/** WCAG 2 contrast ratio between two opaque hex colors. */
export function contrastRatio(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
