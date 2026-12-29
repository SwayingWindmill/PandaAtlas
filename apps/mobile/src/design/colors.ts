/** White, black and one pink. Every other colour comes out of a photo. */
const DAY = {
  page: "#ffffff",
  /** A quiet surface on the page. */
  ground: "#eceeef",
  ink: "#000000",
  /** Ink for what matters less, still easy to read on the page and the ground. */
  soft: "#54595b",
  line: "#dfe2e4",
};

const NIGHT: typeof DAY = {
  page: "#000000",
  ground: "#1c1f21",
  ink: "#ffffff",
  soft: "#b1b7ba",
  line: "#2d3134",
};

export const PALETTE = { light: DAY, dark: NIGHT } as const;
export type Colors = typeof DAY;

/** The same by day and by night, and always with black on it. */
export const PINK = {
  flat: "#ff9c94",
  ink: "#1c0a08",
  /** Lit from above. */
  lit: "linear-gradient(to bottom, #ffb0a8 0%, #ff9188 100%)",
  ring: "linear-gradient(160deg, #ffb7b0 0%, #ff8a80 100%)",
} as const;

/** Words on a photo, or on the dark colour a photo goes on in, are white. */
export const ON_PHOTO = {
  ink: "#ffffff",
  foot: "linear-gradient(to bottom, rgba(0,0,0,0) 38%, rgba(0,0,0,0.76) 100%)",
  head: "linear-gradient(to bottom, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 100%)",
  /** Below a photo that no colour was read from. */
  ground: "#3a4148",
} as const;

/** The dark room where faces are guessed, by day and by night. */
export const ROOM = { flat: "#0b0c0d", lit: "radial-gradient(circle at 50% 36%, #303336 0%, #050505 72%)", button: "linear-gradient(to bottom, #ffffff 0%, #eceff0 100%)", white: "#ffffff", ink: "#000000", quiet: "rgba(255,255,255,0.14)", dim: "rgba(255,255,255,0.4)", soft: "#b9c0c4" } as const;

/** On the photos of 认脸, which lie on black from edge to edge. */
export const ASK = {
  foot: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.8) 34%, #000000 100%)",
  told: "linear-gradient(to bottom, rgba(0,0,0,0) 54%, rgba(0,0,0,0.7) 77%, rgba(0,0,0,0.93) 100%)",
  edge: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, #000000 100%)",
  line: "rgba(255,255,255,0.28)",
  /** Over a photo that is out, and over one that was missed. */
  out: "rgba(0,0,0,0.68)",
  missed: "rgba(0,0,0,0.55)",
  veil: "rgba(0,0,0,0.8)",
  /** The eye patches of a panda that is not known yet. */
  unknown: "#7b858a",
} as const;

export const BLACK = "#000000";

/** What lies on a dark part of a page: a row nothing fills yet, and the way to a place. */
export const DUSK = "#24292c";

/** The map of where they live, by night. */
export const MAP = {
  sea: "#0a0c0d",
  head: "linear-gradient(to bottom, rgba(0,0,0,0.87) 0%, rgba(0,0,0,0.66) 55%, rgba(0,0,0,0) 100%)",
  foot: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.73) 45%, rgba(0,0,0,0.93) 100%)",
  card: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 100%)",
  track: "rgba(255,255,255,0.4)",
  /** Behind a white line. */
  behind: "rgba(0,0,0,0.5)",
  lift: "0px 5px 14px rgba(0,0,0,0.6)",
  halo: "rgba(255,156,148,0.34)",
} as const;

/** The tiles on the home screen of the phone. */
export const TILE = {
  /** Behind a panda on its birthday, and at its foot. */
  birthday: "linear-gradient(to bottom, #ffc4bd 0%, #ff9188 100%)",
  birthdayFoot: "linear-gradient(to bottom, #ff958c00 0%, #ff958c 74%)",
  /** Over a panda that rests. */
  asleep: "rgba(0,0,0,0.6)",
  strip: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.82) 100%)",
  /** Behind small words on a photo. */
  behind: "rgba(0,0,0,0.45)",
  /** What a home screen may look like behind them. */
  wall: "radial-gradient(100% 46% at 80% 0%, #c3d2d5 0%, #c3d2d500 100%), radial-gradient(90% 40% at 0% 46%, #a9c0c6 0%, #a9c0c600 100%), linear-gradient(to bottom, #93abb3 0%, #7d98a3 52%, #3b4d5b 100%)",
} as const;

/** The bar that floats over a page. */
export const BAR = { light: "#fdfefe", dark: "#222528" } as const;

/** What lifts a thing off what it lies on. */
export const LIFT = {
  button: "inset 0px 1.5px 0px rgba(255,255,255,0.55), 0px 12px 26px -8px rgba(15,24,34,0.4)",
  bar: "inset 0px 1px 0px rgba(255,255,255,0.7), 0px 1px 2px rgba(15,24,34,0.15), 0px 18px 40px -6px rgba(15,24,34,0.32)",
  photo: "0px 2px 4px rgba(15,24,34,0.12), 0px 12px 26px -6px rgba(15,24,34,0.26)",
} as const;

/** `#rrggbb` that lets this much through: a photo fades into its colour through these. */
export const seeThrough = (hex: string, alpha: number) => `${hex}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/** The names the class-name colours go by (`bg-ground`, `text-soft`). */
export const CSS_COLORS: readonly (readonly [cssName: string, role: keyof Colors])[] = [
  ["page", "page"],
  ["ground", "ground"],
  ["ink", "ink"],
  ["soft", "soft"],
  ["line", "line"],
];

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
