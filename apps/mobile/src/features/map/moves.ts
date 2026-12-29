import { queryOptions } from "@tanstack/react-query";
import { findMoves, onChinaMap, placeWords } from "@zhipanda/my-panda/places";

import { localToday } from "@/features/engagement/seen";
import { loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";
import type { Shown } from "@/features/portraits/shot";
import { COUNTRY } from "@/features/roster/places";
import { loadLifeEvents } from "@/lib/public-data";

import { type Spot, spotOf } from "./camera";

interface MoveEnd extends Spot {
  name: string;
}

export interface Move {
  key: string;
  /** "2026-06-18" */
  on: string;
  pandas: Shown[];
  from: MoveEnd | null;
  to: MoveEnd;
}

type Place = NonNullable<ReturnType<Awaited<ReturnType<typeof loadPlaces>>["get"]>>;

/** Abroad, the country says more than the name of a zoo. */
export function moveEnd(place: Pick<Place, "slug" | "placeType" | "countryCode" | "latitude" | "longitude"> | undefined, published: string | null): MoveEnd | null {
  if (!place || !published || place.placeType === "coarse_location" || typeof place.latitude !== "number" || typeof place.longitude !== "number") return null;
  const { name } = placeWords(place.slug, published, "zh");
  const country = onChinaMap(place.countryCode) ? "" : COUNTRY[place.countryCode ?? ""] ?? "";
  return { name: name.startsWith(country) ? name : country + name, ...spotOf({ latitude: place.latitude, longitude: place.longitude }) };
}

/** Who has moved lately, the latest first. */
export function movesQueryOptions() {
  return queryOptions({
    queryKey: ["public", "moves"],
    queryFn: async () => {
      const [events, pandas, places] = await Promise.all([loadLifeEvents(), loadPandaIndex(), loadPlaces()]);
      const { moves, thisYear } = findMoves(events, localToday(new Date()));
      const byId = new Map(pandas.map((panda) => [panda.id, panda]));
      const endOf = (id: string | null) => {
        const place = id ? places.get(id) : undefined;
        return moveEnd(place, placeName(place));
      };
      return {
        thisYear,
        moves: moves.flatMap(({ on, from, to, pandaIds }): Move[] => {
          const [end, travellers] = [endOf(to), pandaIds.flatMap((id) => byId.get(id) ?? [])];
          return end && travellers.length > 0 ? [{ key: `${on} ${from} ${to}`, on, pandas: travellers, from: endOf(from), to: end }] : [];
        }),
      };
    },
    staleTime: 300_000,
    networkMode: "always",
    // What it is made of has been asked for twice already.
    retry: false,
  });
}
