/** Sky and hill colours by the height of the sun in degrees, midnight to noon and noon to midnight. */
type LightStop = readonly [sunHeight: number, sky: string, hill: string];

const NIGHT = ["#16235e", "#1f3183"] as const;

export const MORNING: readonly LightStop[] = [
  [-90, ...NIGHT],
  [-15, ...NIGHT],
  [-7, "#4b3f9e", "#5f4fbb"],
  [-1, "#e58aa6", "#d96a8f"],
  [6, "#ffb59b", "#f98f74"],
  [18, "#a8d56a", "#7fc048"],
  [34, "#7cc850", "#57ad34"],
];

export const EVENING: readonly LightStop[] = [
  [-90, ...NIGHT],
  [-15, ...NIGHT],
  [-7, "#5a2f8f", "#6d3aa6"],
  [-1, "#e2455f", "#c9335a"],
  [6, "#ff8648", "#f26a2c"],
  [16, "#fbc53c", "#f0a81f"],
  [30, "#9ccc48", "#74b636"],
  [40, "#7cc850", "#57ad34"],
];

/** What is written on a hill or the sky: white on dark ground, near black on light. */
export const HILL_INK = { light: "#ffffff", dark: "#050505" } as const;
