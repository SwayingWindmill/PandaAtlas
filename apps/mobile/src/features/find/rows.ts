import type { components } from "@zhipanda/api-client";
import {
  type PandaActivity,
  type PandaHome,
  cityOfZone,
  daysUntilBirthday,
  fullDate,
  isDark,
  likelyActivity,
  localDay,
  localTime,
  pandaHomes,
  placeTimeZone,
  sharedClocks,
  yearsOld,
} from "@zhipanda/my-panda";

import { type PandaListItem, normalizeTerm, placeName } from "@/features/pandas/pandas";

type Schemas = components["schemas"];

export type FindView = "homes" | "years" | "all";

export type FindRow =
  | { kind: "clock"; key: string; offset: number; city: string; time: string; activity: PandaActivity; dark: boolean; mixed: boolean }
  | { kind: "home"; key: string; home: PandaHome<PandaListItem>; dark: boolean | null; birthdays: ReadonlySet<string> }
  | { kind: "year"; key: string; year: string; pandas: PandaListItem[] }
  | { kind: "faces"; key: string; pandas: PandaListItem[] }
  | { kind: "result"; key: string; panda: PandaListItem; last: boolean };

const youngestFirst = (left: PandaListItem, right: PandaListItem) => (right.birthDate ?? "").localeCompare(left.birthDate ?? "");

function hasBirthday(panda: PandaListItem, today: number): boolean {
  const born = fullDate(panda.birthDate);
  // The day it is born is not a birthday yet.
  return born !== null && daysUntilBirthday(born, today) === 0 && yearsOld(born, today) > 0;
}

/**
 * Where the living pandas are, under the time it is there now. A clock is dark when the home with the most pandas is,
 * the one right under it: far west in China it is light for two hours more.
 */
export function homeRows(pandas: readonly PandaListItem[], places: ReadonlyMap<string, Schemas["PublicPlaceSummaryDto"]>, now: Date): FindRow[] {
  const homes = pandaHomes(
    [...places.values()]
      // A coarse location is only a country, so nobody can be said to live "there".
      .filter((place) => place.placeType !== "coarse_location")
      .map((place) => ({
        slug: place.slug,
        name: placeName(place) ?? place.nameEn ?? place.slug,
        timeZone: placeTimeZone(place.countryCode, place.longitude),
        position:
          place.latitude === undefined || place.longitude === undefined ? null : { latitude: place.latitude, longitude: place.longitude },
      })),
    pandas,
    (panda, slug) => panda.alive && panda.placeId !== null && places.get(panda.placeId)?.slug === slug,
    youngestFirst,
  );
  return sharedClocks(homes, now).flatMap((clock): FindRow[] => {
    const time = localTime(now, clock.timeZone);
    const today = localDay(now, clock.timeZone);
    const lit = clock.homes.map((home) => ({ home, dark: home.position ? isDark(now, home.position) : null }));
    return [
      {
        kind: "clock",
        key: `clock${clock.offset}`,
        offset: clock.offset,
        city: cityOfZone(clock.timeZone, "zh"),
        time,
        activity: likelyActivity(time),
        dark: lit[0]?.dark === true,
        mixed: lit.some(({ dark }) => dark) && lit.some(({ dark }) => dark === false),
      },
      ...lit.map(({ home, dark }): FindRow => ({
        kind: "home",
        key: home.slug,
        home,
        dark,
        birthdays: new Set(home.pandas.filter((panda) => hasBirthday(panda, today)).map((panda) => panda.id)),
      })),
    ];
  });
}

/** The pandas of each year of birth, the latest year first. */
export function yearRows(pandas: readonly PandaListItem[]): Extract<FindRow, { kind: "year" }>[] {
  const years = new Map<string, PandaListItem[]>();
  for (const panda of pandas) {
    const year = panda.birthDate?.slice(0, 4);
    if (year) years.set(year, [...(years.get(year) ?? []), panda]);
  }
  return [...years]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([year, born]) => ({ kind: "year", key: year, year, pandas: born.sort(youngestFirst) }));
}

/** A wall of faces, so many to a row. */
export function faceRows(pandas: readonly PandaListItem[], columns: number): Extract<FindRow, { kind: "faces" }>[] {
  return Array.from({ length: Math.ceil(pandas.length / columns) }, (_, row) => {
    const shown = pandas.slice(row * columns, (row + 1) * columns);
    return { kind: "faces", key: shown[0]!.id, pandas: shown };
  });
}

export function resultRows(pandas: readonly PandaListItem[]): FindRow[] {
  return pandas.map((panda, index) => ({ kind: "result", key: panda.id, panda, last: index === pandas.length - 1 }));
}

export interface FaceFilter {
  life: "alive" | "deceased" | null;
  sex: "male" | "female" | null;
  twins: boolean;
}

export const EVERY_FACE: FaceFilter = { life: null, sex: null, twins: false };

/** Only what the record states counts: a panda nobody knows to be alive is neither living nor deceased. */
export function filterFaces(pandas: readonly PandaListItem[], { life, sex, twins }: FaceFilter, twinSlugs: ReadonlySet<string>): PandaListItem[] {
  return pandas.filter(
    (panda) => (!life || panda[life]) && (!sex || panda.sex === sex) && (!twins || twinSlugs.has(panda.slug)),
  );
}

/** The countries with pandas, as a fan types them. Hermes has no Intl.DisplayNames. */
const COUNTRY: Record<string, string> = {
  AT: "奥地利",
  AU: "澳大利亚",
  CN: "中国",
  DE: "德国",
  ES: "西班牙",
  FR: "法国",
  JP: "日本",
  KR: "韩国",
  MY: "马来西亚",
  NL: "荷兰",
  RU: "俄罗斯",
  SG: "新加坡",
  US: "美国",
};

/** The zoos and bases a search names: the name itself first, then its beginning, a part of it, and its country. */
export function matchPlaces(institutions: readonly Schemas["PublicInstitutionSummaryDto"][], query: string): { slug: string; name: string }[] {
  const needle = normalizeTerm(query);
  if (!needle) return [];
  // One or two letters are part of nearly every English name.
  const anywhere = !/^[a-z0-9]{1,2}$/.test(needle);
  return institutions
    .flatMap((institution) => {
      const terms = [institution.nameZh, institution.nameEn].flatMap((name) => (name ? [normalizeTerm(name)] : []));
      const at = Math.min(...terms.map((term) => (term === needle ? 0 : term.startsWith(needle) ? 1 : anywhere && term.includes(needle) ? 2 : 4)), COUNTRY[institution.countryCode ?? ""] === needle ? 3 : 4);
      return at < 4 ? [{ at, slug: institution.slug, name: institution.nameZh ?? institution.nameEn ?? institution.slug }] : [];
    })
    .sort((left, right) => left.at - right.at || left.name.localeCompare(right.name, "zh-CN"))
    .map(({ slug, name }) => ({ slug, name }));
}
