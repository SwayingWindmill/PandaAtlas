import type { PandaIndexQuery } from "@/features/panda-index/panda-index-query";
import type { V2PublicPandaListItem } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import { fullDate, placeTimeZone, zoneOffset } from "@/lib/my-panda/panda-day";
import type { PublicPlaceSummary } from "@/lib/types";

export const PAGE_SIZE = 48;
/** How many pandas a place or a year shows before the rest are one tap away. */
export const FACES_SHOWN = 10;

export type IndexPanda = Pick<V2PublicPandaListItem,
  "id" | "slug" | "legacy_slugs" | "name_zh" | "name_en" | "gender" | "status" | "birth_date" | "current_place" | "search_terms">;

/** What time it is there and what it is doing can only be told of a panda known to be alive. */
function livesAt(panda: IndexPanda, place: string): boolean {
  return panda.status === "alive" && panda.current_place?.slug === place;
}

/** A place with the pandas published as living there. */
export interface PandaHome {
  slug: string;
  name: string;
  timeZone: string | null;
  position: { latitude: number; longitude: number } | null;
  pandas: IndexPanda[];
}

/** Homes whose clocks show the same time. */
export interface SharedClock {
  offset: number;
  /** That of the home with the most pandas. */
  timeZone: string;
  homes: PandaHome[];
}

export function placeName(place: PublicPlaceSummary, locale: PublicLocale): string {
  const inLocale = place.names.find((name) => name.language === (locale === "zh" ? "zh-Hans" : "en"));
  return (inLocale ?? place.names[0])?.value ?? place.canonical_slug;
}

export function indexName(panda: Pick<IndexPanda, "name_zh" | "name_en">, locale: PublicLocale): string {
  return locale === "zh" ? panda.name_zh : panda.name_en ?? panda.name_zh;
}

function byName(locale: PublicLocale) {
  const collator = new Intl.Collator(locale === "zh" ? "zh-CN" : "en", { sensitivity: "base", numeric: true });
  return (left: IndexPanda, right: IndexPanda) => collator.compare(indexName(left, locale), indexName(right, locale));
}

const youngestFirst = (left: IndexPanda, right: IndexPanda) => (right.birth_date ?? "").localeCompare(left.birth_date ?? "");

export function pandaHomes(pandas: readonly IndexPanda[], places: readonly PublicPlaceSummary[], locale: PublicLocale): PandaHome[] {
  return places
    // A coarse location is only a country, so nobody can be said to live "there".
    .filter((place) => place.place_type !== "coarse_location")
    .map((place) => ({
      slug: place.canonical_slug,
      name: placeName(place, locale),
      timeZone: placeTimeZone(place.country_code, place.position?.longitude),
      position: place.position ?? null,
      pandas: pandas
        .filter((panda) => livesAt(panda, place.canonical_slug))
        .sort((left, right) => youngestFirst(left, right) || byName(locale)(left, right)),
    }))
    .filter((home) => home.pandas.length > 0)
    .sort((left, right) => right.pandas.length - left.pandas.length || left.slug.localeCompare(right.slug));
}

/** The homes by the time on their clocks, the time with the most pandas first. */
export function sharedClocks(homes: readonly PandaHome[], now: Date): SharedClock[] {
  const clocks = new Map<number, SharedClock>();
  for (const home of homes) {
    if (!home.timeZone) continue;
    const offset = zoneOffset(now, home.timeZone);
    const clock = clocks.get(offset);
    if (clock) clock.homes.push(home);
    else clocks.set(offset, { offset, timeZone: home.timeZone, homes: [home] });
  }
  const count = (clock: SharedClock) => clock.homes.reduce((sum, home) => sum + home.pandas.length, 0);
  return [...clocks.values()].sort((left, right) => count(right) - count(left) || left.offset - right.offset);
}

export function birthYear(panda: Pick<IndexPanda, "birth_date">): string | null {
  return /^(?:19|20)\d\d/u.exec(panda.birth_date ?? "")?.[0] ?? null;
}

/** The pandas of each year, the latest year first. */
export function birthYears(pandas: readonly IndexPanda[]): Array<{ year: string; pandas: IndexPanda[] }> {
  const years = new Map<string, IndexPanda[]>();
  for (const panda of pandas) {
    const year = birthYear(panda);
    if (year) years.set(year, [...(years.get(year) ?? []), panda]);
  }
  return [...years]
    .map(([year, born]) => ({ year, pandas: born.sort(youngestFirst) }))
    .sort((left, right) => right.year.localeCompare(left.year));
}

export function plainTerm(value: string): string {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase().replace(/[\s_\-:,.()'’]+/gu, "");
}

/** 0 for the name itself, 1 for its beginning, 2 for a part of it, null when it is not in any name. */
function closeness(panda: IndexPanda, term: string): number | null {
  const names = [panda.name_zh, panda.name_en ?? "", ...(panda.search_terms ?? [])]
    // An address such as "ai-li-chengdu-2013" is not a name.
    .filter((name) => name !== panda.slug && !panda.legacy_slugs.includes(name))
    .map(plainTerm);
  if (names.includes(term)) return 0;
  if (names.some((name) => name.startsWith(term))) return 1;
  return names.some((name) => name.includes(term)) ? 2 : null;
}

export function listPandas(pandas: readonly IndexPanda[], query: PandaIndexQuery, locale: PublicLocale) {
  const term = plainTerm(query.q);
  // Punctuation alone is in no name.
  if (query.q && !term) return { total: 0, page: 1, pages: 1, shown: [] };
  const found = pandas.flatMap((panda) => {
    if (query.place && !livesAt(panda, query.place)) return [];
    if (query.born && birthYear(panda) !== query.born) return [];
    if (query.status && panda.status !== query.status) return [];
    if (query.sex && panda.gender !== query.sex) return [];
    const close = term ? closeness(panda, term) : 0;
    return close === null ? [] : [{ panda, close }];
  });
  const compare = byName(locale);
  found.sort((left, right) => left.close - right.close
    || (query.born || query.place ? youngestFirst(left.panda, right.panda) : 0)
    || compare(left.panda, right.panda));
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const page = Math.min(query.page, pages);
  return { total: found.length, page, pages, shown: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((item) => item.panda) };
}

/** Today's birthday can only be told of a living panda whose day of birth is known. */
export function countedBirthDate(panda: IndexPanda): string | null {
  return panda.status === "alive" ? fullDate(panda.birth_date) : null;
}
