import type { components } from "@zhipanda/api-client";
import { queryOptions } from "@tanstack/react-query";
import { placeTimeZone } from "@zhipanda/my-panda";
import type { VisitHours } from "@zhipanda/my-panda/opening-hours";

import { comparePandas } from "@/features/pandas/order";
import { type PandaListItem, toPandaListItem } from "@/features/pandas/pandas";
import { api } from "@/lib/api";
import { queryClient } from "@/lib/query-client";

import { streamOf } from "./streams";

type Schemas = components["schemas"];
type Institution = Schemas["PublicInstitutionSummaryDto"];
type Place = Schemas["PublicPlaceSummaryDto"];
type Tip = Schemas["FacilityVisitTipDto"];
type LocalText = Schemas["LocalizedTextDto"];

export interface Route {
  to: string;
  /** Where one changes, and how to go on from there; none at the gate itself. */
  stops: { name: string; onward: string | null; by: "metro" | "bus" | "walk" | null }[];
}

export interface Facility {
  id: string;
  slug: string;
  name: string;
  hours: VisitHours | null;
  /** The same hours in words, or all there is to say about them. */
  openingHours: string | null;
  admission: string | null;
  /** Where in it the pandas are. */
  pandaArea: string | null;
  address: string | null;
  tips: { topic: Tip["topic"]; text: string }[];
  routes: Route[];
  taxis: { from: string; yuan: number; minutes: readonly number[] }[];
  /** The day all this was last checked, and where it came from. */
  verifiedOn: string | null;
  sourceUrls: string[];
  coordinates: { latitude: number; longitude: number } | null;
  timeZone: string | null;
}

export interface InstitutionDetail {
  slug: string;
  name: string;
  summary: string | null;
  liveCamUrl: string | null;
  websiteUrl: string | null;
  verifiedOn: string | null;
  sources: string[];
  facilities: Facility[];
  residents: PandaListItem[];
  former: PandaListItem[];
}

const nameOf = (institution: Institution) => institution.nameZh ?? institution.nameEn ?? institution.slug;

/** Every published institution, shared while the result is fresh. */
export function loadInstitutionList(): Promise<Institution[]> {
  return queryClient.fetchQuery(institutionListQueryOptions());
}

export function institutionListQueryOptions() {
  return queryOptions({
    queryKey: ["public", "institutions"],
    staleTime: 300_000,
    networkMode: "always",
    queryFn: async () => {
      const { data } = await api.GET("/api/v2/institutions");
      if (!data) throw new Error("Institutions unavailable");
      return data.items;
    },
  });
}

const zh = (text: LocalText | undefined): string | null => text?.zh ?? null;

function facilityOf(place: Place): Facility {
  const guide = place.visitGuide;
  return {
    id: place.placeId,
    slug: place.slug,
    name: place.nameZh ?? place.nameEn ?? place.slug,
    hours: guide?.hours ?? null,
    openingHours: zh(guide?.openingHours),
    admission: zh(guide?.admission),
    pandaArea: zh(guide?.pandaArea),
    address: zh(guide?.address),
    tips: (guide?.tips ?? []).flatMap(({ topic, text }) => (text.zh ? [{ topic, text: text.zh }] : [])),
    routes: (guide?.routes ?? []).flatMap(({ to, stops }) =>
      to.zh ? [{ to: to.zh, stops: stops.flatMap(({ name, onward, by }) => (name.zh ? [{ name: name.zh, onward: zh(onward), by: by ?? null }] : [])) }] : [],
    ),
    taxis: (guide?.taxis ?? []).flatMap(({ from, yuan, minutes }) => (from.zh ? [{ from: from.zh, yuan, minutes }] : [])),
    verifiedOn: guide?.verifiedOn ?? null,
    sourceUrls: guide?.sourceUrls ?? [],
    timeZone: place.longitude === undefined ? null : placeTimeZone(place.countryCode, place.longitude),
    coordinates:
      place.latitude !== undefined && place.longitude !== undefined ? { latitude: place.latitude, longitude: place.longitude } : null,
  };
}

export function institutionQueryOptions(slug: string) {
  return queryOptions({
    queryKey: ["public", "institution", slug],
    staleTime: 300_000,
    networkMode: "always",
    queryFn: async (): Promise<InstitutionDetail> => {
      const { data } = await api.GET("/api/v2/institutions/{slug}", { params: { path: { slug } } });
      if (!data) throw new Error(`Institution ${slug} unavailable`);
      const { institution, places, residents = [], former = [] } = data;
      const profile = institution.profile;

      return {
        slug: institution.slug,
        name: nameOf(institution),
        summary: profile?.summary?.zh ?? null,
        liveCamUrl: streamOf(institution.slug, profile?.liveCamUrl),
        websiteUrl: profile?.websiteUrl ?? null,
        verifiedOn: profile?.verifiedOn ?? null,
        sources: profile?.sourceUrls ?? [],
        facilities: places.map(facilityOf),
        residents: residents.map(toPandaListItem).sort(comparePandas),
        former: former.map(({ panda }) => toPandaListItem(panda)),
      };
    },
  });
}

/** "https://www.panda.org.cn/about" → "panda.org.cn", for naming a source in one line. */
export function hostname(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] ?? url;
}
