import { queryOptions } from "@tanstack/react-query";
import { placeTimeZone } from "@zhipanda/my-panda";

import { type PandaListItem, loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";

import type { Home, Sitter } from "./land";
import { sizeFor } from "./land";
import { PICTURES } from "./pictures";
import { shortPlace } from "./places";

type Places = Awaited<ReturnType<typeof loadPlaces>>;

function homeOf(panda: PandaListItem, places: Places): Home | null {
  const place = panda.placeId ? places.get(panda.placeId) : undefined;
  const name = placeName(place);
  // A coarse location is only a country or region: no one hill, no one clock.
  if (!place || !name || place.placeType === "coarse_location" || typeof place.latitude !== "number" || typeof place.longitude !== "number") return null;
  return { slug: place.slug, name: shortPlace(name), lat: place.latitude, lng: place.longitude, timeZone: placeTimeZone(place.countryCode, place.longitude) };
}

/** The pandas on the hills: recorded as alive, with a picture. */
export function toSitters(pandas: readonly PandaListItem[], places: Places, now: number): Sitter[] {
  return pandas.flatMap((panda) => {
    const picture = PICTURES[panda.slug];
    if (!picture || !panda.alive) return [];
    return [{
      id: panda.id,
      slug: panda.slug,
      name: panda.name,
      birthDate: panda.birthDate,
      home: homeOf(panda, places),
      shape: picture.shape,
      size: Math.round(sizeFor(panda.birthDate, now) * picture.tall * 1000) / 1000,
    }];
  });
}

export function sittersQueryOptions() {
  return queryOptions({
    queryKey: ["public", "hill-sitters"],
    queryFn: async () => {
      const [pandas, places] = await Promise.all([loadPandaIndex(), loadPlaces()]);
      return toSitters(pandas, places, Date.now());
    },
    staleTime: 300_000,
    networkMode: "always",
  });
}
