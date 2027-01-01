import { queryOptions } from "@tanstack/react-query";
import { fullDate } from "@zhipanda/my-panda";
import { type Found, PandaFinder, type PandaToFind, type PlaceToFind } from "@zhipanda/my-panda/find";

import { aboutOf, loadPandaIndex, loadPlaces, type PandaListItem, placeName } from "@/features/pandas/pandas";
import { HEROES } from "@/features/portraits/heroes";
import { type Home, loadRoster, type Panda } from "@/features/roster/roster";

export type PandaInSearch = PandaListItem & PandaToFind;
export interface PlaceInSearch extends PlaceToFind {
  venue: Home["venue"];
}
export type Hit = Found<PandaInSearch, PlaceInSearch>;
export type Finder = PandaFinder<PandaInSearch, PlaceInSearch>;

/** `fullNames` has the whole name of each place by its slug. */
export function finderOf(pandas: readonly PandaListItem[], roster: readonly Panda[], fullNames: ReadonlyMap<string, string>): Finder {
  const homes = new Map(roster.flatMap(({ home }) => (home ? [[home.slug, home] as const] : [])));
  const homeOf = new Map(roster.map(({ slug, home }) => [slug, home?.slug ?? null]));
  return new PandaFinder(
    pandas.map((panda) => {
      const home = homeOf.get(panda.slug) ?? null;
      return {
        ...panda,
        born: panda.birthDate,
        home,
        known: (panda.alive ? 8 : 0) + (panda.slug in HEROES ? 6 : 0) + (home ? 3 : 0) + (panda.hasFullBleedCover ? 2 : 0),
      };
    }),
    [...homes.values()].map(({ slug, name, mark, venue }) => ({ slug, name, names: [mark, fullNames.get(slug) ?? name], venue })),
  );
}

export function finderQueryOptions() {
  return queryOptions({
    queryKey: ["public", "finder"],
    queryFn: async () => {
      // Without the places, pandas can still be found by name.
      const [pandas, roster, places] = await Promise.all([loadPandaIndex(), loadRoster().catch(() => []), loadPlaces().catch(() => null)]);
      return finderOf(pandas, roster, new Map([...(places?.values() ?? [])].map((place) => [place.slug, placeName(place) ?? place.slug])));
    },
    // Without places it is asked for again the next time.
    staleTime: ({ state }) => (state.data?.places.length ? 300_000 : 0),
    networkMode: "always",
    // What it is made of has been asked for twice already.
    retry: false,
  });
}

/** Why it was found, and who it is. */
export function whyFound({ panda, by, word }: Extract<Hit, { kind: "panda" }>): string | null {
  const about = aboutOf(panda);
  const born = by === "born" ? fullDate(panda.birthDate) : null;
  if (born) {
    const [year, month, day] = born.split("-").map(Number);
    return [`${year} 年 ${month} 月 ${day} 日出生`, about?.split("，")[1]].filter(Boolean).join("，");
  }
  const reason = by === "nickname" ? `大家叫它${word}` : by === "also" ? `也叫${word}` : by === "latin" && panda.latin !== panda.name ? panda.latin : null;
  return [reason, about].filter(Boolean).join("，") || null;
}
