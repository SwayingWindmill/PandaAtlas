import { queryOptions } from "@tanstack/react-query";
import { placeTimeZone } from "@zhipanda/my-panda";

import { streamOf } from "@/features/institutions/streams";
import { loadInstitutionList } from "@/features/institutions/institutions";
import { type PandaListItem, loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";

import type { Home, Sitter } from "./land";
import { sizeFor } from "./land";
import { PICTURES } from "./pictures";
import { shortPlace } from "./places";

type Places = Awaited<ReturnType<typeof loadPlaces>>;
type Venues = ReadonlyMap<string, { slug: string; stream: string | null }>;
const NO_VENUES: Venues = new Map();

function homeOf(panda: PandaListItem, places: Places, venues: Venues): Home | null {
  const place = panda.placeId ? places.get(panda.placeId) : undefined;
  const name = placeName(place);
  // A coarse location is only a country or region: no one hill, no one clock.
  if (!place || !name || place.placeType === "coarse_location" || typeof place.latitude !== "number" || typeof place.longitude !== "number") return null;
  const venue = place.institutionId ? venues.get(place.institutionId) : undefined;
  return {
    slug: place.slug,
    venue: venue?.slug ?? null,
    stream: venue?.stream ?? null,
    name: shortPlace(name), lat: place.latitude, lng: place.longitude, timeZone: placeTimeZone(place.countryCode, place.longitude),
  };
}

/** The pandas on the hills: recorded as alive, with a picture. */
export function toSitters(pandas: readonly PandaListItem[], places: Places, now: number, venues: Venues = NO_VENUES): Sitter[] {
  return pandas.flatMap((panda) => {
    const picture = PICTURES[panda.slug];
    if (!picture || !panda.alive) return [];
    return [{
      id: panda.id,
      slug: panda.slug,
      name: panda.name,
      birthDate: panda.birthDate,
      home: homeOf(panda, places, venues),
      shape: picture.shape,
      size: Math.round(sizeFor(panda.birthDate, now) * picture.tall * 1000) / 1000,
    }];
  });
}

export function sittersQueryOptions() {
  return queryOptions({
    queryKey: ["public", "hill-sitters"],
    queryFn: async () => {
      const [pandas, places, institutions] = await Promise.all([loadPandaIndex(), loadPlaces(), loadInstitutionList().catch(() => [])]);
      const venues = new Map(institutions.map((item) => [item.institutionId, { slug: item.slug, stream: streamOf(item.slug, item.profile?.liveCamUrl) }]));
      return toSitters(pandas, places, Date.now(), venues);
    },
    staleTime: 300_000,
    networkMode: "always",
    // What it is made of has been asked for twice already.
    retry: false,
  });
}
