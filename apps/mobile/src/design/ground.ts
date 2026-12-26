import { HILL_INK } from "./hill-light.ts";
import { type Lab, type Spot, blend, lightAt, toHex, toLab } from "./sun.ts";

const BLACK: Lab = [0, 0, 0];
const WHITE = toLab([1, 1, 1]);

export interface Ground {
  /** Three hills behind each other, the first the colour of the hill in front. */
  tones: readonly [string, string, string];
  ink: string;
  /** Ink for what matters less, still easy to read. */
  soft: string;
  /** A line, or the empty part of a bar. */
  faint: string;
}

/** WCAG 2 contrast ratio between two opaque hex colours. */
export function contrastRatio(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** The hill in front, and what is written on it. */
export function frontOf(hill: Lab): { front: Lab; page: string; onFront: keyof typeof HILL_INK } {
  let front: Lab = [hill[0] * 0.9, hill[1], hill[2]];
  let page = toHex(front);
  const dark = contrastRatio(page, HILL_INK.light) >= contrastRatio(page, HILL_INK.dark) - 1.5;
  // Small text is read here, so at dusk the hill gives way until its ink stands out.
  while (contrastRatio(page, dark ? HILL_INK.light : HILL_INK.dark) < 4.8) {
    front = blend(front, dark ? BLACK : WHITE, 0.03);
    page = toHex(front);
  }
  return { front, page, onFront: dark ? "light" : "dark" };
}

/** The colours of a page that lies on a hill, by the light there now. */
export function groundAt(ms: number, spot: Spot): Ground {
  const { front, page, onFront } = frontOf(lightAt(ms, spot).hill);
  const dark = onFront === "light";
  const inkLab = dark ? WHITE : BLACK;
  let soft: string = dark ? HILL_INK.light : HILL_INK.dark;
  for (let part = 0.4; part > 0; part -= 0.04) {
    const mixed = toHex(blend(inkLab, front, part));
    if (contrastRatio(mixed, page) < 4.6) continue;
    soft = mixed;
    break;
  }
  return {
    tones: [page, toHex(blend(front, BLACK, 0.09)), toHex(blend(front, WHITE, 0.09))],
    ink: dark ? HILL_INK.light : HILL_INK.dark,
    soft,
    faint: toHex(blend(front, inkLab, 0.2)),
  };
}

/** The colour roles screens read, from one ground: a page is one colour and its ink. */
export function pageColors({ tones: [page, shade], ink, soft, faint }: Ground) {
  return {
    groupedBackground: page,
    background: page,
    card: page,
    label: ink,
    secondaryLabel: soft,
    tertiaryLabel: soft,
    separator: faint,
    tint: ink,
    graphic: ink,
    button: ink,
    buttonLabel: page,
    destructive: ink,
    warning: ink,
    fill: faint,
    pressed: shade,
    onMedia: "#ffffff",
    mediaPlaceholder: shade,
    glassFallback: "rgba(0,0,0,0.38)",
  };
}

export type ColorRole = keyof ReturnType<typeof pageColors>;

/** The names the class-name colours go by (`bg-secondary`, `text-muted-foreground`). */
export const CSS_COLORS: readonly (readonly [cssName: string, role: ColorRole])[] = [
  ["background", "background"],
  ["foreground", "label"],
  ["card", "card"],
  ["popover", "card"],
  ["primary", "tint"],
  ["primary-foreground", "buttonLabel"],
  ["button", "button"],
  ["graphic", "graphic"],
  ["secondary", "fill"],
  ["secondary-foreground", "label"],
  ["muted", "fill"],
  ["muted-foreground", "secondaryLabel"],
  ["accent", "pressed"],
  ["accent-foreground", "label"],
  ["destructive", "destructive"],
  ["border", "separator"],
  ["input", "fill"],
  ["ring", "tint"],
  ["warning", "warning"],
  ["on-media", "onMedia"],
  ["media-placeholder", "mediaPlaceholder"],
  ["glass-fallback", "glassFallback"],
];
