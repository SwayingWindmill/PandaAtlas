import type { PhotoFocus } from "../picks.ts";
import { FACES, STAMPED } from "./face-spots.ts";
import { LOOKS } from "./photo-looks.ts";

export * from "./face-spots.ts";
export * from "./photo-looks.ts";

/** What the tables here know a photo by: the start of its file name. */
export function photoKey(url: string): string {
  return url.slice(url.lastIndexOf("/") + 1).slice(0, 10);
}

/** How much wider than the head a round window is. */
const ROOM = 1.32;
/** A window cut from fewer pixels than this looks blurred. */
const SHARP = 90;
/** A photo with a shorter side than this looks blurred as the large picture of a page or a card. */
const LARGE = 400;

/** A photo in an upright or a wide window is only blown up where its panda would be tiny. */
const PORTRAIT = { room: 5, atLeast: 480, down: 0.46 };
/** With a shorter side than this, a cover is not good enough to fill half a screen. */
const PORTRAIT_SHARP = 560;

const percent = (value: number) => Math.round(value * 1000) / 10;

interface Crop {
  /** Width of the window over its height. */
  ratio: number;
  /** How many times half the head wide the window is. */
  room: number;
  /** The fewest pixels of the photo across it. */
  atLeast: number;
  /** How far down in it the face is. */
  down: number;
}

/** The window on a face, as the point that `object-position` and `transform-origin` share and the scale about it. */
function cropTo(slug: string, url: string, { ratio, room, atLeast, down }: Crop): PhotoFocus | null {
  const key = photoKey(url);
  const spot = FACES[slug];
  const look = LOOKS[key];
  if (spot?.photo !== key || !look) return null;
  const [, , width, height] = look;
  const [x, y, half] = spot.at;
  const widest = Math.min(width, height * ratio);
  const across = Math.min(widest, Math.max(atLeast, half * width * room));
  const along = (size: number, window: number, at: number, part: number) =>
    size - window < 1 ? 50 : percent(Math.min(size - window, Math.max(0, at * size - window * part)) / (size - window));
  return { x: along(width, across, x, 0.5), y: along(height, across / ratio, y, down), zoom: Math.round((widest / across) * 100) / 100 };
}

/** Crops a panda's cover to its face. Null where nobody has looked for the face in this photo. */
export function faceFocus(slug: string, url: string): PhotoFocus | null {
  return cropTo(slug, url, { ratio: 1, room: 2 * ROOM, atLeast: 2 * SHARP, down: 0.5 });
}

/** Crops a cover to the panda in it, for a window this much wider than high. Null where the photo cannot fill one. */
export function portraitFocus(slug: string, url: string, ratio: number): PhotoFocus | null {
  const key = photoKey(url);
  const look = LOOKS[key];
  if (!look || STAMPED.has(key) || Math.min(look[2], look[3]) < PORTRAIT_SHARP) return null;
  return cropTo(slug, url, { ratio, ...PORTRAIT });
}

/** The dark colour of a photo, for a page to go on in. White can be read on it. */
export function photoGround(url: string): string | null {
  return LOOKS[photoKey(url)]?.[1] ?? null;
}

/** Whether a cover can be shown large: it is not known to be small, and nobody has stamped it. */
export function fitsLarge(url: string): boolean {
  const key = photoKey(url);
  const look = LOOKS[key];
  return !STAMPED.has(key) && (!look || Math.min(look[2], look[3]) >= LARGE);
}
