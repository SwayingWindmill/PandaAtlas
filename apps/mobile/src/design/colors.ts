/** One colour by day and one by night, with black and white. Every page is one of them and its ink. */
const DAY = {
  page: "#d3e4b6",
  /** The ground a panda sits on. */
  ground: "#bfd59c",
  ink: "#10170f",
  /** A panda's name behind its white head. */
  name: "#10170f",
  /** Ink for what matters less, still easy to read on the page and the ground. */
  soft: "#3f4f39",
  line: "#abc487",
  /** The dark part of a page, where faces are guessed. */
  stage: "#10170f",
  onStage: "#fbfdf7",
  softOnStage: "#a5b39d",
};

const NIGHT: typeof DAY = {
  page: "#14211a",
  ground: "#1d2f24",
  ink: "#eff5e9",
  name: "#a9c288",
  soft: "#a3b8a6",
  line: "#33493c",
  stage: "#080e0a",
  onStage: "#eff5e9",
  softOnStage: "#93a797",
};

/** A panda's face without the panda: white fur and black patches, by day and by night. */
export const FACE = { fur: "#fbfdf7", patch: "#10170f" } as const;

export const PALETTE = { light: DAY, dark: NIGHT } as const;
export type Colors = typeof DAY;

/** The names the class-name colours go by (`bg-ground`, `text-soft`). */
export const CSS_COLORS: readonly (readonly [cssName: string, role: keyof Colors])[] = [
  ["page", "page"],
  ["ground", "ground"],
  ["ink", "ink"],
  ["soft", "soft"],
  ["line", "line"],
  ["stage", "stage"],
  ["on-stage", "onStage"],
  ["soft-on-stage", "softOnStage"],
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
