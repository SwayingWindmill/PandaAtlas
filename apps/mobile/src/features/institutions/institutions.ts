import type { components } from "@zhipanda/api-client";
import { queryOptions } from "@tanstack/react-query";
import { placeTimeZone } from "@zhipanda/my-panda";

import { comparePandas } from "@/features/pandas/order";
import { type PandaListItem, toPandaListItem } from "@/features/pandas/pandas";
import { api } from "@/lib/api";
import { queryClient } from "@/lib/query-client";

import { streamOf } from "./streams";

export interface FormerResident {
  panda: PandaListItem;
  from: number | null;
  to: number | null;
  bornHere: boolean;
}

type Schemas = components["schemas"];
type Institution = Schemas["PublicInstitutionSummaryDto"];
type Place = Schemas["PublicPlaceSummaryDto"];
type Tip = Schemas["FacilityVisitTipDto"];

const KIND: Record<NonNullable<Institution["profile"]>["kind"], string> = {
  zoo: "动物园",
  breeding_center: "繁育研究基地",
  wildlife_park: "野生动物园",
};

const COUNTRY: Record<string, string> = { CN: "中国", US: "美国", JP: "日本", KR: "韩国", GB: "英国", DE: "德国", FR: "法国" };

const TIP: Record<Tip["topic"], string> = {
  best_time: "什么时候去",
  finding_pandas: "怎么找到熊猫",
  getting_there: "怎么去",
  good_to_know: "提示",
};

export interface Facility {
  id: string;
  name: string;
  /** Opening hours, tickets, panda area and address, in the order a visitor checks them. */
  guide: { label: string; value: string }[];
  tips: { label: string; text: string }[];
  /** The day the guide's hours and prices were last checked, and where they came from. */
  verifiedOn: string | null;
  sourceUrls: string[];
  coordinates: { latitude: number; longitude: number } | null;
  timeZone: string | null;
  /** When the pandas are usually up and resting, as the facility publishes it. */
  viewing: { active: TimeWindow[]; nap: TimeWindow | null } | null;
  photoSpots: { name: string; window: TimeWindow | null }[];
}

/** A same-day local span, "HH:MM". */
export interface TimeWindow {
  start: string;
  end: string;
}

export interface InstitutionDetail {
  slug: string;
  name: string;
  meta: string;
  summary: string | null;
  liveCamUrl: string | null;
  websiteUrl: string | null;
  verifiedOn: string | null;
  sources: string[];
  facilities: Facility[];
  residents: PandaListItem[];
  former: FormerResident[];
  bornHere: number;
}

const nameOf = (institution: Institution) => institution.nameZh ?? institution.nameEn ?? institution.slug;

function metaOf(institution: Institution): string {
  const kind = institution.profile ? KIND[institution.profile.kind] : null;
  const country = institution.countryCode ? (COUNTRY[institution.countryCode] ?? null) : null;
  return [kind, country].filter(Boolean).join("　");
}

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

function facilityOf(place: Place): Facility {
  const guide = place.visitGuide;
  const rows: [string, Schemas["LocalizedTextDto"] | undefined][] = [
    ["开放时间", guide?.openingHours],
    ["门票", guide?.admission],
    ["熊猫馆", guide?.pandaArea],
    ["地址", guide?.address],
  ];
  return {
    id: place.placeId,
    name: place.nameZh ?? place.nameEn ?? place.slug,
    guide: rows.flatMap(([label, text]) => (text?.zh ? [{ label, value: text.zh }] : [])),
    tips: (guide?.tips ?? []).flatMap((tip) => (tip.text.zh ? [{ label: TIP[tip.topic], text: tip.text.zh }] : [])),
    verifiedOn: guide?.verifiedOn ?? null,
    sourceUrls: guide?.sourceUrls ?? [],
    viewing: guide?.viewing
      ? {
          active: [...guide.viewing.activeWindows].sort((a, b) => a.start.localeCompare(b.start)),
          nap: guide.viewing.napWindow ?? null,
        }
      : null,
    photoSpots: (guide?.photoSpots ?? []).flatMap((spot) => (spot.name.zh ? [{ name: spot.name.zh, window: spot.window ?? null }] : [])),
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
      const { institution, places, residents = [], former = [], bornHereCount = 0 } = data;
      const profile = institution.profile;

      return {
        slug: institution.slug,
        name: nameOf(institution),
        meta: metaOf(institution),
        summary: profile?.summary?.zh ?? null,
        liveCamUrl: streamOf(institution.slug, profile?.liveCamUrl),
        websiteUrl: profile?.websiteUrl ?? null,
        verifiedOn: profile?.verifiedOn ?? null,
        sources: profile?.sourceUrls ?? [],
        facilities: places.map(facilityOf),
        residents: residents.map(toPandaListItem).sort(comparePandas),
        former: former.map((item) => ({
          panda: toPandaListItem(item.panda),
          from: item.fromYear ?? null,
          to: item.toYear ?? null,
          bornHere: item.bornHere,
        })),
        bornHere: bornHereCount,
      };
    },
  });
}

/** "https://www.panda.org.cn/about" → "panda.org.cn", for naming a source in one line. */
export function hostname(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] ?? url;
}
