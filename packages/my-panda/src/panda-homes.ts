import { zoneOffset } from "./panda-day.ts";

/** A place pandas are published as living at. */
export interface HomePlace {
  slug: string;
  name: string;
  timeZone: string | null;
  position: { latitude: number; longitude: number } | null;
}

export interface PandaHome<P> extends HomePlace {
  pandas: P[];
}

/** Homes whose clocks show the same time. */
export interface SharedClock<P> {
  offset: number;
  /** That of the home with the most pandas. */
  timeZone: string;
  homes: PandaHome<P>[];
}

/** The places somebody lives at, the one with the most pandas first. */
export function pandaHomes<P>(
  places: readonly HomePlace[],
  pandas: readonly P[],
  livesAt: (panda: P, slug: string) => boolean,
  compare: (left: P, right: P) => number,
): PandaHome<P>[] {
  return places
    .map((place) => ({ ...place, pandas: pandas.filter((panda) => livesAt(panda, place.slug)).sort(compare) }))
    .filter((home) => home.pandas.length > 0)
    .sort((left, right) => right.pandas.length - left.pandas.length || left.slug.localeCompare(right.slug));
}

/** The homes by the time on their clocks, the time with the most pandas first. */
export function sharedClocks<P>(homes: readonly PandaHome<P>[], now: Date): SharedClock<P>[] {
  const clocks = new Map<number, SharedClock<P>>();
  for (const home of homes) {
    if (!home.timeZone) continue;
    const offset = zoneOffset(now, home.timeZone);
    const clock = clocks.get(offset);
    if (clock) clock.homes.push(home);
    else clocks.set(offset, { offset, timeZone: home.timeZone, homes: [home] });
  }
  const count = (clock: SharedClock<P>) => clock.homes.reduce((sum, home) => sum + home.pandas.length, 0);
  return [...clocks.values()].sort((left, right) => count(right) - count(left) || left.offset - right.offset);
}

// The city that stands for each time zone panda homes are in, by the names panda fans know those homes under.
const CITIES: Readonly<Record<string, Record<"zh" | "en", string>>> = {
  "America/Chicago": { zh: "孟菲斯", en: "Memphis" },
  "America/Los_Angeles": { zh: "圣地亚哥", en: "San Diego" },
  "America/Mexico_City": { zh: "墨西哥城", en: "Mexico City" },
  "America/New_York": { zh: "华盛顿", en: "Washington" },
  "Asia/Bangkok": { zh: "清迈", en: "Chiang Mai" },
  "Asia/Hong_Kong": { zh: "香港", en: "Hong Kong" },
  "Asia/Jakarta": { zh: "雅加达", en: "Jakarta" },
  "Asia/Kuala_Lumpur": { zh: "吉隆坡", en: "Kuala Lumpur" },
  "Asia/Macau": { zh: "澳门", en: "Macau" },
  "Asia/Qatar": { zh: "多哈", en: "Doha" },
  "Asia/Seoul": { zh: "首尔", en: "Seoul" },
  "Asia/Shanghai": { zh: "北京", en: "Beijing" },
  "Asia/Singapore": { zh: "新加坡", en: "Singapore" },
  "Asia/Taipei": { zh: "台北", en: "Taipei" },
  "Asia/Tokyo": { zh: "东京", en: "Tokyo" },
  "Australia/Adelaide": { zh: "阿德莱德", en: "Adelaide" },
  "Europe/Amsterdam": { zh: "阿姆斯特丹", en: "Amsterdam" },
  "Europe/Berlin": { zh: "柏林", en: "Berlin" },
  "Europe/Brussels": { zh: "布鲁塞尔", en: "Brussels" },
  "Europe/Copenhagen": { zh: "哥本哈根", en: "Copenhagen" },
  "Europe/Helsinki": { zh: "赫尔辛基", en: "Helsinki" },
  "Europe/London": { zh: "爱丁堡", en: "Edinburgh" },
  "Europe/Madrid": { zh: "马德里", en: "Madrid" },
  "Europe/Moscow": { zh: "莫斯科", en: "Moscow" },
  "Europe/Paris": { zh: "博瓦勒", en: "Beauval" },
  "Europe/Vienna": { zh: "维也纳", en: "Vienna" },
};

export function cityOfZone(timeZone: string, locale: "zh" | "en"): string {
  return CITIES[timeZone]?.[locale] ?? timeZone.slice(timeZone.lastIndexOf("/") + 1).replaceAll("_", " ");
}
