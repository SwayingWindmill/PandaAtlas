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

const percent = (value: number) => Math.round(value * 1000) / 10;

/** Crops a panda's cover to its face. Null where nobody has looked for the face in this photo. */
export function faceFocus(slug: string, url: string): PhotoFocus | null {
  const key = photoKey(url);
  const spot = FACES[slug];
  const look = LOOKS[key];
  if (spot?.photo !== key || !look) return null;
  const [, , width, height] = look;
  const short = Math.min(width, height) / 2;
  const half = Math.min(short, Math.max(SHARP, spot.at[2] * width * ROOM));
  // A square window as wide as the photo's short side is zoomed about the point that keeps the face in the middle.
  const along = (size: number, at: number) =>
    size - 2 * half < 1 ? 50 : percent((Math.min(size - half, Math.max(half, at * size)) - half) / (size - 2 * half));
  return { x: along(width, spot.at[0]), y: along(height, spot.at[1]), zoom: Math.round((short / half) * 100) / 100 };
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
