import {
  HOME_PICKS,
  type HomePick,
  type PandaActivity,
  dayOfLife,
  daysUntilBirthday,
  fullDate,
  isDark,
  likelyActivity,
  localDay,
  localTime,
  placeTimeZone,
  yearsOld,
} from "@zhipanda/my-panda";

import type { PandaListItem } from "@/features/pandas/pandas";

/** The one panda a fan chose. It stays on this device; no account is needed. */
export interface MyPanda {
  id: string;
  slug: string;
  name: string;
}

export function parseMyPanda(stored: string | null): MyPanda | null {
  if (!stored) return null;
  try {
    const value = JSON.parse(stored) as Partial<MyPanda> | null;
    if (typeof value?.id !== "string" || typeof value.slug !== "string" || typeof value.name !== "string") return null;
    return { id: value.id, slug: value.slug, name: value.name };
  } catch {
    return null;
  }
}

/** Where a panda lives, as the places list has it. */
export interface HomePlace {
  slug: string;
  placeType: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
}

export const ACTIVITY: Record<PandaActivity, string> = { eating: "吃竹子", resting: "睡觉", playing: "闲逛" };

export interface PandaNow {
  /** Null when the day it was born is not known. */
  age: { days: number; years: number; untilBirthday: number } | null;
  /** Null when nobody knows where it lives. */
  clock: { time: string; dark: boolean | null; doing: string } | null;
}

/** How old a panda is and what time it is where it lives. Only a panda recorded as alive has a now. */
export function pandaNow(
  panda: Pick<PandaListItem, "alive" | "birthDate">,
  place: HomePlace | undefined,
  now: Date,
): PandaNow {
  if (!panda.alive) return { age: null, clock: null };
  // A coarse location is only a country or region, so it has no one local time.
  const zone = place && place.placeType !== "coarse_location" ? placeTimeZone(place.countryCode, place.longitude) : null;
  const birthDate = fullDate(panda.birthDate);
  const today = localDay(now, zone ?? "Asia/Shanghai");
  const time = zone ? localTime(now, zone) : null;
  return {
    age: birthDate
      ? { days: dayOfLife(birthDate, today), years: yearsOld(birthDate, today), untilBirthday: daysUntilBirthday(birthDate, today) }
      : null,
    clock: time
      ? {
          time,
          dark:
            place?.latitude !== undefined && place.longitude !== undefined
              ? isDark(now, { latitude: place.latitude, longitude: place.longitude })
              : null,
          doing: `大概在${ACTIVITY[likelyActivity(time)]}`,
        }
      : null,
  };
}

/** Other living pandas born on the same day of the year, three at most. */
export function birthdayMates(panda: Pick<PandaListItem, "id" | "birthDate">, pandas: readonly PandaListItem[]): string[] {
  const day = fullDate(panda.birthDate)?.slice(5);
  if (!day) return [];
  return pandas
    .filter((other) => other.id !== panda.id && other.alive && fullDate(other.birthDate)?.slice(5) === day)
    .slice(0, 3)
    .map((other) => other.name);
}

export interface UpcomingBirthday {
  panda: PandaListItem;
  inDays: number;
  /** The age it turns that day. */
  age: number;
}

/** The living pandas whose birthdays come next, soonest first. Most are born in summer, so in winter that can be months away. */
export function nextBirthdays(pandas: readonly PandaListItem[], today: number, count: number): UpcomingBirthday[] {
  return pandas
    .flatMap((panda) => {
      const birthDate = panda.alive ? fullDate(panda.birthDate) : null;
      if (!birthDate) return [];
      const inDays = daysUntilBirthday(birthDate, today);
      // The day it is born is not a birthday yet.
      const age = yearsOld(birthDate, today + inDays * 86_400_000);
      return age > 0 ? [{ panda, inDays, age }] : [];
    })
    .sort((a, b) => a.inDays - b.inDays || a.panda.name.localeCompare(b.panda.name, "zh-CN"))
    .slice(0, count);
}

export interface Suggestion {
  panda: PandaListItem;
  pick: HomePick | null;
}

/** The well-known pandas a new fan is offered. A database without them, as in tests, offers any living ones. */
export function suggestedPandas(pandas: readonly PandaListItem[]): Suggestion[] {
  const bySlug = new Map(pandas.filter((panda) => panda.alive).map((panda) => [panda.slug, panda]));
  const picks = HOME_PICKS.flatMap((pick) => {
    const panda = bySlug.get(pick.slug);
    return panda ? [{ panda, pick }] : [];
  });
  if (picks.length > 0) return picks;
  return [...bySlug.values()].slice(0, HOME_PICKS.length).map((panda) => ({ panda, pick: null }));
}

export function pickOf(slug: string): HomePick | null {
  return HOME_PICKS.find((pick) => pick.slug === slug) ?? null;
}
