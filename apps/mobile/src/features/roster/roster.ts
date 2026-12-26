import { queryOptions } from "@tanstack/react-query";
import { daysUntilBirthday, fullDate, localDay, placeTimeZone, yearsOld } from "@zhipanda/my-panda";

import { CHENGDU, type Spot } from "@/design/sun";
import { loadInstitutionList } from "@/features/institutions/institutions";
import { streamOf } from "@/features/institutions/streams";
import { type PandaListItem, loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";
import { PICTURES } from "@/features/portraits/pictures";

import { shortPlace } from "./places";

export interface Home extends Spot {
  slug: string;
  /** The page of the place, by the slug of who runs it. */
  venue: string | null;
  /** Where its pandas can be watched live. */
  stream: string | null;
  name: string;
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
}

type Places = Awaited<ReturnType<typeof loadPlaces>>;
type Venues = ReadonlyMap<string, { slug: string; stream: string | null }>;

const HOME_TIME = "Asia/Shanghai";

export const hasPicture = ({ slug }: { slug: string }) => slug in PICTURES;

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
    name: shortPlace(name),
    abroad: place.countryCode !== "CN",
    lat: place.latitude,
    lng: place.longitude,
    timeZone: placeTimeZone(place.countryCode, place.longitude),
  };
}

export function toRoster(pandas: readonly PandaListItem[], places: Places, venues: Venues = new Map()): Panda[] {
  return pandas
    .filter((panda) => panda.alive)
    .map((panda) => ({ id: panda.id, slug: panda.slug, name: panda.name, birthDate: panda.birthDate, home: homeOf(panda, places, venues) }));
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

export const spotOf = (panda: Panda | undefined): Spot => panda?.home ?? CHENGDU;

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
  const drawn = ({ pandas: here }: HomeGroup) => here.filter(hasPicture).length;
  return [...groups.values()].sort((a, b) => drawn(b) - drawn(a) || b.pandas.length - a.pandas.length || a.home.slug.localeCompare(b.home.slug));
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

/** Whose birthday it is today where they live, and how old they are. */
export function birthdaysOn(pandas: readonly Panda[], now: Date): { panda: Panda; age: number }[] {
  return pandas.flatMap((panda) => {
    const born = fullDate(panda.birthDate);
    const today = todayAt(panda, now);
    if (!born || daysUntilBirthday(born, today) !== 0) return [];
    const age = yearsOld(born, today);
    return age > 0 ? [{ panda, age }] : [];
  });
}
