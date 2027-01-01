import { queryOptions } from "@tanstack/react-query";
import { daysUntilBirthday, fullDate, localDay, placeTimeZone, yearsOld } from "@zhipanda/my-panda";
import { FACES } from "@zhipanda/my-panda/photos";
import { onChinaMap, placeWords } from "@zhipanda/my-panda/places";

import { loadInstitutionList } from "@/features/institutions/institutions";
import { streamOf } from "@/features/institutions/streams";
import { type PandaListItem, loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";
import { HEROES } from "@/features/portraits/heroes";
import { queryClient } from "@/lib/query-client";

export interface Home {
  slug: string;
  lat: number;
  lng: number;
  /** The page of the place, by the slug of who runs it. */
  venue: string | null;
  /** Where its pandas can be watched live. */
  stream: string | null;
  name: string;
  /** The one word that marks it on a map. */
  mark: string;
  abroad: boolean;
  timeZone: string | null;
}

/** A panda recorded as alive. */
export interface Panda {
  id: string;
  slug: string;
  name: string;
  birthDate: string | null;
  home: Home | null;
  /** Its cover photo was found fit to be shown large to whoever comes by: clear, and without a stamp on it. */
  hasFullBleedCover: boolean;
}

type Places = Awaited<ReturnType<typeof loadPlaces>>;
type Venues = ReadonlyMap<string, { slug: string; stream: string | null }>;

const HOME_TIME = "Asia/Shanghai";

/** Its face shows well enough in its photo to be told from others. */
export const hasFace = ({ slug }: { slug: string }) => slug in HEROES || FACES[slug]?.clear === true;

function homeOf(panda: PandaListItem, places: Places, venues: Venues): Home | null {
  const place = panda.placeId ? places.get(panda.placeId) : undefined;
  const name = placeName(place);
  // A coarse location is only a country or region: no one gate, no one clock.
  if (!place || !name || place.placeType === "coarse_location" || typeof place.latitude !== "number" || typeof place.longitude !== "number") return null;
  const venue = place.institutionId ? venues.get(place.institutionId) : undefined;
  return {
    slug: place.slug,
    venue: venue?.slug ?? null,
    stream: venue?.stream ?? null,
    ...placeWords(place.slug, name, "zh"),
    abroad: !onChinaMap(place.countryCode),
    lat: place.latitude,
    lng: place.longitude,
    timeZone: placeTimeZone(place.countryCode, place.longitude),
  };
}

export function toRoster(pandas: readonly PandaListItem[], places: Places, venues: Venues = new Map()): Panda[] {
  return pandas
    .filter((panda) => panda.alive)
    .map((panda) => ({ id: panda.id, slug: panda.slug, name: panda.name, birthDate: panda.birthDate, home: homeOf(panda, places, venues), hasFullBleedCover: panda.hasFullBleedCover }));
}

export function loadRoster(): Promise<Panda[]> {
  return queryClient.fetchQuery(rosterQueryOptions());
}

export function rosterQueryOptions() {
  return queryOptions({
    queryKey: ["public", "roster"],
    queryFn: async () => {
      const [pandas, places, institutions] = await Promise.all([loadPandaIndex(), loadPlaces(), loadInstitutionList().catch(() => [])]);
      return toRoster(pandas, places, new Map(institutions.map((item) => [item.institutionId, { slug: item.slug, stream: streamOf(item.slug, item.profile?.liveCamUrl) }])));
    },
    staleTime: 300_000,
    networkMode: "always",
    // What it is made of has been asked for twice already.
    retry: false,
  });
}

const todayAt = (panda: Pick<Panda, "home">, now: Date) => localDay(now, panda.home?.timeZone ?? HOME_TIME);

/** "6 岁", or the year it was born when no more than that is written down. */
export function ageOf(panda: Pick<Panda, "birthDate" | "home">, now: Date): string | null {
  const born = fullDate(panda.birthDate);
  if (!born) return panda.birthDate ? `${panda.birthDate.slice(0, 4)} 年生` : null;
  const years = yearsOld(born, todayAt(panda, now));
  return years > 0 ? `${years} 岁` : "不到 1 岁";
}

export interface HomeGroup {
  home: Home;
  pandas: Panda[];
}

/** The homes with the most pandas one can see here come first. */
export function byHome(pandas: readonly Panda[]): HomeGroup[] {
  const groups = new Map<string, HomeGroup>();
  for (const panda of pandas) {
    if (!panda.home) continue;
    const group = groups.get(panda.home.slug) ?? { home: panda.home, pandas: [] };
    group.pandas.push(panda);
    groups.set(panda.home.slug, group);
  }
  const known = ({ pandas: here }: HomeGroup) => here.filter(hasFace).length;
  return [...groups.values()].sort((a, b) => known(b) - known(a) || b.pandas.length - a.pandas.length || a.home.slug.localeCompare(b.home.slug));
}

/** The youngest first; those whose year of birth is not known last. */
export const byAge = (pandas: readonly Panda[]): Panda[] =>
  [...pandas].sort((a, b) => (b.birthDate ?? "").localeCompare(a.birthDate ?? "") || a.slug.localeCompare(b.slug));

/** Every panda with a known day of birth, the next birthday first. */
export function comingBirthdays(pandas: readonly Panda[], now: Date): { panda: Panda; age: number; left: number }[] {
  return pandas
    .flatMap((panda) => {
      const born = fullDate(panda.birthDate);
      if (!born) return [];
      const today = todayAt(panda, now);
      const left = daysUntilBirthday(born, today);
      const age = yearsOld(born, today + left * 86_400_000);
      return age > 0 ? [{ panda, age, left }] : [];
    })
    .sort((a, b) => a.left - b.left || a.panda.slug.localeCompare(b.panda.slug));
}
