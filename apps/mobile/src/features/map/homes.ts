import { likelyActivity, localTime } from "@zhipanda/my-panda";
import { type EarthPoint, kilometresBetween } from "@zhipanda/world-map";
import type { Href } from "expo-router";

import { HEROES } from "@/features/portraits/heroes";
import { DOING } from "@/features/roster/places";
import { type Home, type Panda, byAge, byHome, hasFace } from "@/features/roster/roster";

import { spotOf } from "./camera";
import type { MapPlace } from "./marks";

/** A home of pandas on the map. */
export interface MapHome extends MapPlace {
  home: Home;
  /** Whom one can see best comes first. */
  pandas: Panda[];
}

const placeOfHome = ({ home }: MapHome): EarthPoint => ({ latitude: home.lat, longitude: home.lng });

/** The fan's own panda stands for its home, or else one with a photo fit to be shown large. */
export function mapHomes(roster: readonly Panda[], mine: string | undefined): MapHome[] {
  const fit = (panda: Panda) => 4 * Number(panda.hasFullBleedCover) + 2 * Number(panda.slug === mine) + Number(panda.slug in HEROES) + Number(hasFace(panda));
  return byHome(roster).map(({ home, pandas }) => ({
    ...spotOf({ latitude: home.lat, longitude: home.lng }),
    slug: home.slug,
    mark: home.mark,
    count: pandas.length,
    home,
    pandas: byAge(pandas).sort((a, b) => fit(b) - fit(a)),
  }));
}

/** From the fan outwards, or from where the fan's own panda lives. */
export function byDistance(homes: readonly MapHome[], you: EarthPoint | null, mine: string | undefined): MapHome[] {
  const own = homes.find(({ pandas }) => pandas.some(({ slug }) => slug === mine)) ?? homes[0];
  if (!own) return [];
  const from = you ?? placeOfHome(own);
  return homes.map((home) => ({ home, far: kilometresBetween(from, placeOfHome(home)) })).sort((a, b) => a.far - b.far).map(({ home }) => home);
}

/** The page of a home, or of the one that lives there where nobody has one. */
export const homeHref = ({ home, pandas }: MapHome): Href =>
  home.venue ? { pathname: "/institutions/[slug]", params: { slug: home.venue, site: home.slug } } : { pathname: "/pandas/[slug]", params: { slug: pandas[0]!.slug } };

export function farFrom(you: EarthPoint, home: MapHome): string {
  const far = kilometresBetween(you, placeOfHome(home));
  const rounded = far < 100 ? Math.round(far) : Math.round(far / 10) * 10;
  return `${String(rounded).replace(/\B(?=(\d{3})+$)/gu, ",")} 公里`;
}

const activityAt = ({ home }: MapHome, now: Date) => (home.timeZone ? likelyActivity(localTime(now, home.timeZone)) : null);

/** "161 只里，141 只大概在吃竹子。" */
export function eatingLine(homes: readonly MapHome[], now: Date, later: boolean): string {
  const all = homes.reduce((sum, { count }) => sum + count, 0);
  const eating = homes.reduce((sum, home) => sum + (activityAt(home, now) === "eating" ? home.count : 0), 0);
  return `${all} 只里，${eating} 只${later ? "那时" : ""}${DOING.eating}。`;
}

/** What they are likely doing, with their own time where it is another than in China. */
export function doingLine(home: MapHome, now: Date): string | null {
  const activity = activityAt(home, now);
  if (!activity) return null;
  return home.home.abroad ? `当地 ${localTime(now, home.home.timeZone!)}，${DOING[activity]}` : DOING[activity];
}
