import { daysUntilBirthday, fullDate, localDay, yearsOld } from "@zhipanda/my-panda";

import type { Spot } from "@/design/sun";

// Who sits on which hill. Everyone sits, so one height fits all; cubs come smaller.

/** Points at a camera distance of 1. */
export const TALL = 190;
/** How deep they sit in the grass, as a part of their height. */
export const SINK = 0.045;
const SHOULDER = 0.74;

export interface Home extends Spot {
  slug: string;
  /** The page of the place, by the slug of who runs it. */
  venue: string | null;
  /** Where its pandas can be watched live. */
  stream: string | null;
  name: string;
  timeZone: string | null;
}

/** A panda that has a picture. */
export interface Sitter {
  id: string;
  slug: string;
  name: string;
  birthDate: string | null;
  home: Home | null;
  /** Width by height of its picture. */
  shape: number;
  /** Its height beside a grown panda's. */
  size: number;
}

/** Whose birthday it is today where they live, and how old they are. */
export function birthdaysAt(pandas: readonly Sitter[], ms: number): { index: number; age: number }[] {
  return pandas.flatMap((panda, index) => {
    const born = fullDate(panda.birthDate);
    const today = localDay(new Date(ms), panda.home?.timeZone ?? "Asia/Shanghai");
    if (!born || daysUntilBirthday(born, today) !== 0) return [];
    const age = yearsOld(born, today);
    return age > 0 ? [{ index, age }] : [];
  });
}

export interface Group {
  key: string;
  name: string;
  spot: Spot | null;
  timeZone: string | null;
  who: number[];
}

export interface Row {
  at: number;
  seed: number;
  group: Group;
  /** Where the middle of its people is, sideways. */
  middle: number;
  who: number[];
  x: Map<number, number>;
  index: number;
}

export type Order = "home" | "year" | "known" | "found" | "round";

export interface Land {
  order: Order;
  rows: Row[];
  length: number;
  /** Walking on past the last hill leads back to the first. */
  loops: boolean;
  /** Set when every row is on the screen at once, for finding a face. */
  crowd: { scale: number } | null;
}

/** The same number for the same input, 0 to 1. */
export function chance(n: number): number {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
}

/** The outline of a hill. The picture in `paint.ts` draws the same line. */
export function curve(x: number, seed: number): number {
  return Math.sin(x * 0.0062 + seed * 4.7) * 24 + Math.sin(x * 0.0141 + seed * 9.1) * 6;
}

const room = (panda: Sitter) => panda.shape * panda.size * TALL * 1.16 * SHOULDER;

/** Cubs grow up over three years. Without a birth date a panda is drawn grown. */
export function sizeFor(birthDate: string | null, now: number): number {
  if (!birthDate || birthDate.length < 7) return 1;
  const months = (now - Date.parse(`${birthDate}-15`.slice(0, 10))) / 2_629_800_000;
  if (months < 8) return 0.62;
  if (months < 14) return 0.74;
  if (months < 26) return 0.85;
  return months < 40 ? 0.94 : 1;
}

export function byHome(pandas: readonly Sitter[], who: readonly number[]): Group[] {
  const groups = new Map<string, Group>();
  for (const index of who) {
    const home = pandas[index]?.home;
    if (!home) continue;
    const group = groups.get(home.slug) ?? { key: home.slug, name: home.name, spot: { lat: home.lat, lng: home.lng }, timeZone: home.timeZone, who: [] };
    group.who.push(index);
    groups.set(home.slug, group);
  }
  // From east to west, the way the sun goes.
  return [...groups.values()].sort((a, b) => (b.spot?.lng ?? 0) - (a.spot?.lng ?? 0));
}

export function byYear(pandas: readonly Sitter[]): Group[] {
  const groups = new Map<string, Group>();
  pandas.forEach((panda, index) => {
    const year = panda.birthDate?.slice(0, 4) ?? "";
    const group = groups.get(year) ?? { key: year || "0", name: year ? `${year} 年` : "哪年生还不知道", spot: null, timeZone: null, who: [] };
    group.who.push(index);
    groups.set(year, group);
  });
  return [...groups.values()].sort((a, b) => b.key.localeCompare(a.key));
}

const PEOPLE_PER_ROW = 980;

/** With fewer homes than this there is no way round: the same hill would come up twice at once. */
const HOMES_TO_LOOP = 6;

export function seat(pandas: readonly Sitter[], groups: readonly Group[], order: Order, round: boolean): Land {
  const loops = round && groups.length >= HOMES_TO_LOOP;
  const rows: Row[] = [];
  let at = 0;
  for (const group of groups) {
    const total = group.who.reduce((sum, i) => sum + room(pandas[i]!), 0);
    const count = Math.max(1, Math.round(total / PEOPLE_PER_ROW));
    const share = total / count;
    // Homes lie to the left or right of the path, so far hills show between near ones.
    const aside = loops
      ? (chance(rows.length + 41) > 0.5 ? 1 : -1) * (0.35 + 0.65 * chance(rows.length + 17)) * Math.max(0, 620 - Math.min(share, PEOPLE_PER_ROW * 1.2) / 2)
      : 0;
    let next = 0;
    for (let n = 0; n < count; n++) {
      const who: number[] = [];
      let wide = 0;
      while (next < group.who.length && (wide < share - 40 || n === count - 1)) {
        const index = group.who[next++]!;
        wide += room(pandas[index]!);
        who.push(index);
      }
      if (who.length === 0) continue;
      if (n === 0) at += 0.35;
      const x = new Map<number, number>();
      let left = aside - wide / 2;
      for (const index of who) {
        const width = room(pandas[index]!);
        x.set(index, left + width / 2 + (chance(index + 9) - 0.5) * 8);
        left += width;
      }
      rows.push({ at, seed: chance(rows.length + 3) * 10, group, middle: aside, who, x, index: rows.length });
      at += who.length < 4 ? 0.8 : 1;
    }
  }
  return { order, rows, length: Math.max(1, at), loops, crowd: null };
}

/** A round of finding a face: more pandas and more rows each time. */
export function crowdSize(round: number): { across: number; down: number } {
  return { across: round < 3 ? 3 : round < 6 ? 4 : 5, down: Math.min(6, 3 + Math.floor(round / 2)) };
}

export function seatCrowd(who: readonly number[], round: number, spot: Spot, timeZone: string | null): Land {
  const { across, down } = crowdSize(round);
  const group: Group = { key: "round", name: "", spot, timeZone, who: [...who] };
  const scale = Math.min(1.05, 390 / (across * 122));
  const step = ((390 / scale) * 0.96) / across;
  const rows = Array.from({ length: down }, (_, index): Row => {
    const line = who.slice(index * across, (index + 1) * across);
    const shift = (index % 2 ? 1 : -1) * step * 0.14;
    return {
      at: index,
      seed: chance(index + round * 7) * 10,
      group,
      middle: 0,
      who: line,
      x: new Map(line.map((panda, n) => [panda, (n - (line.length - 1) / 2) * step + shift])),
      index,
    };
  }).filter((row) => row.who.length > 0);
  return { order: "round", rows, length: rows.length, loops: false, crowd: { scale } };
}
