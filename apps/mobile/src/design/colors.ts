/** One colour by day and one by night, with black and white: the green of old celadon, in sun and in moonlight. */
const DAY = {
  page: "#eef2e8",
  /** A quiet surface on the page. */
  ground: "#dfe7da",
  ink: "#14201a",
  /** A panda's name behind its white head. */
  name: "#20382a",
  /** Ink for what matters less, still easy to read on the page and the ground. */
  soft: "#3a4a3f",
  line: "#d0dbcb",
  /** The backdrop pandas sit before: its light middle, its edges, its floor, and the shadows on it. */
  sceneLight: "#e4ecdc",
  sceneEdge: "#9bb091",
  sceneFloor: "#8aa283",
  shade: "#2f4a35",
  /** The same where faces are guessed: white heads and black ears both stand out. */
  stage: "#a9bd9f",
  stageLight: "#dbe6d3",
};

const NIGHT: typeof DAY = {
  page: "#0f1a14",
  ground: "#1a2a20",
  ink: "#eef3ea",
  name: "#b4cbb0",
  soft: "#b6c7ba",
  line: "#273b2f",
  sceneLight: "#4a6a56",
  sceneEdge: "#16251d",
  sceneFloor: "#101b15",
  shade: "#050b07",
  stage: "#365443",
  stageLight: "#6d957c",
};

/** What lifts a thing off what it lies on: a button, something cut out and laid down. */
export const LIFT = {
  button: "inset 0px 1px 0px rgba(255,255,255,0.16), 0px 10px 22px -10px rgba(9,18,13,0.6)",
  cut: "0px 2px 3px rgba(9,18,13,0.12), 0px 10px 18px -6px rgba(9,18,13,0.35)",
} as const;

/** Words on a photo are white, by day and by night, over a photo darkened where they stand. */
export const ON_PHOTO = {
  ink: "#ffffff",
  foot: "linear-gradient(to bottom, rgba(8,14,10,0) 42%, rgba(8,14,10,0.74) 100%)",
  head: "linear-gradient(to bottom, rgba(8,14,10,0.46) 0%, rgba(8,14,10,0) 100%)",
} as const;

/** A panda's face without the panda: white fur, black ears and patches, by day and by night. */
export const FACE = { fur: "#fbfdf7", furLow: "#e3e9de", patch: "#1b241d", patchLow: "#0a100b", cast: "#16251c" } as const;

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
