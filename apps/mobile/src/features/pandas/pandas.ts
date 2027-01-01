import type { components } from "@zhipanda/api-client";
import { queryOptions } from "@tanstack/react-query";
import { namesToFindBy } from "@zhipanda/my-panda/find";

import { api } from "@/lib/api";
import { displayName, pandaBirthDate, pandaIsAlive, pandaIsDeceased, pandaSex } from "@/lib/panda";
import { queryClient } from "@/lib/query-client";
import { shortPlace } from "@/features/roster/places";
import { comparePandas } from "./order";

type Schemas = components["schemas"];
type PandaSummary = Schemas["PublicPandaSummaryDto"];
type Place = Schemas["PublicPlaceSummaryDto"];
type PlaceNameInput = Pick<Place, "nameZh" | "nameEn">;

export interface PandaListItem {
  id: string;
  slug: string;
  name: string;
  sex: "male" | "female" | null;
  birthDate: string | null;
  /** Recorded as alive. Neither this nor `deceased` when the record does not say. */
  alive: boolean;
  deceased: boolean;
  place: string | null;
  /** Where it lives now, if anywhere is known. */
  placeId: string | null;
  hasFullBleedCover: boolean;
  /** Its name in Latin letters. */
  latin: string | null;
  /** What fans call it. */
  nicknames: readonly string[];
  /** Other spellings and older names. */
  also: readonly string[];
}

/** Chinese names only: coarse locations carry English text, except the country-level "China". */
export function placeName(place: PlaceNameInput | undefined): string | null {
  if (!place) return null;
  if (place.nameZh) return place.nameZh;
  return place.nameEn === "China" ? "中国" : null;
}

export function loadPlaces(): Promise<Map<string, Place>> {
  return queryClient.fetchQuery(placesQueryOptions());
}

export function placesQueryOptions() {
  return queryOptions({
    queryKey: ["public", "places"],
    networkMode: "always",
    staleTime: 300_000,
    queryFn: async () => {
      const { data } = await api.GET("/api/v2/places");
      if (!data) throw new Error("Places unavailable");
      return new Map(data.items.map((place) => [place.placeId, place]));
    },
  });
}

export function toPandaListItem(panda: PandaSummary): PandaListItem {
  const placeRecord = panda.currentPlace;
  const place = placeName(placeRecord);
  const name = displayName(panda);
  return {
    id: panda.pandaId,
    slug: panda.canonicalSlug,
    name,
    ...namesToFindBy(panda, name, "zh"),
    sex: pandaSex(panda),
    birthDate: pandaBirthDate(panda),
    alive: pandaIsAlive(panda),
    deceased: pandaIsDeceased(panda),
    place,
    placeId: placeRecord?.placeId ?? null,
    hasFullBleedCover: Boolean(panda.hasFullBleedCover),
  };
}

async function buildIndex(): Promise<PandaListItem[]> {
  const { data } = await api.GET("/api/v2/pandas");
  if (!data) throw new Error("Panda list unavailable");
  return data.items.map(toPandaListItem).sort(comparePandas);
}

/** Every published panda, shared across screens while the result is fresh. */
export function loadPandaIndex(): Promise<PandaListItem[]> {
  return queryClient.fetchQuery(pandaIndexQueryOptions());
}

export function pandaIndexQueryOptions() {
  return queryOptions({ queryKey: ["public", "panda-index"], queryFn: buildIndex, staleTime: 300_000, networkMode: "always" });
}

/** Tells apart those who share a name. */
export function aboutOf({ birthDate, deceased, place }: PandaListItem): string | null {
  const born = birthDate ? `${birthDate.slice(0, 4)} 年出生` : null;
  const now = deceased ? "已经离开了我们" : place ? `住在${shortPlace(place)}` : null;
  return [born, now].filter(Boolean).join("，") || null;
}
