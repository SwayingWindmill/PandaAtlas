import type { Moment, Picture } from "./frames";
import type { Frame, TileSize } from "./tile";

/** A tile of the home screen, in points. */
export interface Room { size: TileSize; width: number; height: number }

/** A picture to be drawn. The key is the name of its file. */
export interface Job extends Room { key: string; picture: Picture }

/** 53 bits of a text: enough to tell some hundred pictures apart. */
function hash(text: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** `made` tells the app that draws from an older one, which may have drawn it otherwise. */
export function jobOf(shown: Picture, room: Room, made: string): Job {
  // Only the large one has room for more, which is another every day.
  const picture = shown.kind === "named" && room.size !== "large" ? { ...shown, more: undefined } : shown;
  return { ...room, picture, key: hash(JSON.stringify([made, room.size, Math.round(room.width), Math.round(room.height), picture])) };
}

/** The pictures a widget needs for one moment, by the names they have in its files. */
function parts({ pictures, asks }: Moment, room: Room, rooms: readonly Room[], made: string): [string, Job][] {
  const small = room.size === "small";
  return Object.entries(pictures).flatMap(([part, picture]): [string, Job][] => {
    if (!asks) return part === "" ? [[room.size, jobOf(picture, room, made)]] : [];
    // The small one only asks who it is. It has nothing to press, but shows what was answered on a larger one of the same kind.
    if (small) return part === "Who" ? [[room.size, jobOf(picture, room, made)]] : part === "Right" && rooms.length > 1 ? [[`${room.size}Right`, jobOf(picture, room, made)]] : [];
    return part === "Who" ? [] : [[room.size + part, jobOf(picture, room, made)]];
  });
}

/** All pictures of a widget, the first moment first and each one once. */
export function jobsOf(moments: readonly Moment[], rooms: readonly Room[], made: string): Job[] {
  const jobs = moments.flatMap((moment) => rooms.flatMap((room) => parts(moment, room, rooms, made).map(([, job]) => job)));
  return [...new Map(jobs.map((job) => [job.key, job])).values()];
}

/** No more than `most` moments. The last one is always true, so it takes over where they end. */
export function cut(moments: Moment[], most: number): Moment[] {
  return moments.length > most ? [...moments.slice(0, most - 1), { ...moments.at(-1)!, at: moments[most - 1]!.at }] : moments;
}

/** What a widget is given. From the first moment that is not drawn, it shows the last one, which is always true. */
export function framesOf(moments: readonly Moment[], rooms: readonly Room[], made: string, fileOf: (key: string) => string | undefined): Frame[] {
  const frames = moments.map(({ pictures, ...moment }): Frame | null => {
    const files = rooms.flatMap((room) => parts({ pictures, ...moment }, room, rooms, made)).flatMap(([part, { key }]) => {
      const file = fileOf(key);
      return file ? [[part, file] as const] : [];
    });
    return rooms.every(({ size }) => files.some(([part]) => part === size)) ? { ...moment, files: Object.fromEntries(files) } : null;
  });
  const drawn = frames.filter((frame) => frame !== null);
  if (drawn.length === frames.length) return drawn;
  const gap = frames.indexOf(null);
  const last = frames.at(-1);
  return [...drawn.slice(0, gap), ...(last ? [{ ...last, at: moments[gap]!.at }] : [])];
}
