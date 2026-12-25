import { queryOptions } from "@tanstack/react-query";
import type { components } from "@zhipanda/api-client";
import { type PandaProfile, buildPandaProfile, namedRelatives } from "@zhipanda/my-panda";

import { localToday } from "@/features/engagement/seen";
import { loadInstitutionList } from "@/features/institutions/institutions";
import { memoryPlaces } from "@/features/on-this-day/load";
import { type Memory, memoriesOn } from "@/features/on-this-day/on-this-day";
import { loadPlaces } from "@/features/pandas/pandas";
import { publicMediaUrl } from "@/lib/api";
import { loadPandaCovers } from "@/lib/covers";
import { displayName } from "@/lib/panda";
import { loadLineage } from "@/lib/public-data";
import { loadPandaDetail } from "@/lib/public-panda";

type Schemas = components["schemas"];

export interface Profile extends Omit<PandaProfile, "photos"> {
  /** Cover first; empty when no photo is published. */
  photos: Photo[];
  /**
   * What happened on this day in an earlier year, from its own dated and sourced records. Shown here even
   * for a panda that has died (DECEASED_POLICY); 少显示 on 今天 does not reach its own page.
   */
  memories: Memory[];
  /** The institution page of each place it lived at that has one, by the place's slug. */
  venues: Readonly<Record<string, string>>;
}

export interface Photo {
  id: string;
  url: string;
  /** "照片 王小明 / CC BY 4.0，CC-BY-4.0". */
  credit: string | null;
  /** Who took it, without the archive: "Amaury Laporte". */
  creator: string | null;
  /** Where it was published, said short: the source's publisher, or the archive the credit names. */
  source: string | null;
}

/** "2020-07-20" → "2020 年 7 月 20 日"; month and year precision stay as precise as the record. */
export function longDate(value: string): string {
  const [year, month, day] = value.split("-");
  return [`${year} 年`, month && `${Number(month)} 月`, day && `${Number(day)} 日`].filter(Boolean).join(" ");
}

/**
 * A publisher as a seal or chip says it: the name before its long tail.
 * "Smithsonian National Zoo and Conservation Biology Institute" → "史密森",
 * "Wikimedia Commons contributors" → "Wikimedia", "China.org.cn / Xinhua" → "China.org.cn".
 */
export function shortPublisher(publisher: string): string {
  const short = publisher.split(/\s*\/|['’]s\b|\s+(?:National|Commons|and)\b/)[0]?.trim() || publisher;
  return CHINESE_NAMES[short] ?? short;
}

/** Publishers with a settled Chinese short name. */
const CHINESE_NAMES: Record<string, string> = { Smithsonian: "史密森" };

/** The panda's photos for viewing: cover first, then display order; evidence images are not photos of it. */
export function photosOf(
  media: Schemas["PublicMediaSummaryDto"][],
  evidence: Schemas["PublicEvidenceSummaryDto"][] = [],
): Photo[] {
  const publishers = new Map(evidence.map((source) => [source.sourceId, source.publisher]));
  const seen = new Set<string>();
  return [...media]
    .filter((item) => item.usageRole !== "evidence" && item.mediaType.startsWith("image/"))
    .sort((a, b) => Number(b.usageRole === "cover") - Number(a.usageRole === "cover") || a.displayOrder - b.displayOrder)
    .filter((item) => !seen.has(item.assetId) && Boolean(seen.add(item.assetId)))
    .map((item) => {
      const credit = [item.attributionText ?? item.creator, item.license].filter(Boolean).join("，");
      // "Amaury Laporte / Wikimedia Commons": the person, then the archive that published it.
      const [person, archive] = (item.creator ?? item.attributionText ?? "").split(/\s+\/\s+/);
      const publisher = (item.sourceId && publishers.get(item.sourceId)) || archive;
      return {
        id: item.assetId,
        url: publicMediaUrl(item.objectKey),
        credit: credit ? `照片 ${credit}` : null,
        creator: person?.trim() || null,
        source: publisher ? shortPublisher(publisher) : null,
      };
    });
}

export async function loadPhotos(slug: string): Promise<Photo[]> {
  const detail = await loadPandaDetail(slug);
  return photosOf(detail.media, detail.evidence);
}

export const photosQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["public", "photos", slug],
    queryFn: async () => {
      const detail = await loadPandaDetail(slug);
      return { name: displayName(detail.panda), photos: photosOf(detail.media, detail.evidence) };
    },
    staleTime: 300_000,
    networkMode: "always",
  });

export const photoUrlsQueryOptions = (slugs: string) =>
  queryOptions({
    queryKey: ["public", "photo-urls", slugs],
    queryFn: async () =>
      new Map(
        await Promise.all(
          slugs.split(",").map(async (slug) => {
            try {
              return [slug, (await loadPhotos(slug)).map((photo) => photo.url)] as const;
            } catch {
              return [slug, [] as string[]] as const;
            }
          }),
        ),
      ),
    staleTime: 300_000,
    networkMode: "always",
  });

export const profileQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["public", "profile", slug],
    queryFn: () => loadProfile(slug),
    staleTime: 60_000,
    networkMode: "always",
  });

export async function loadProfile(slug: string): Promise<Profile> {
  const placesPromise = loadPlaces();
  const lineagePromise = loadLineage().catch(() => []);
  const institutionsPromise = loadInstitutionList().catch(() => []);
  // Prevent unhandled rejection if detail fails before places is awaited.
  placesPromise.catch(() => undefined);

  const detail = await loadPandaDetail(slug);
  const { panda, relatives } = detail;
  // Parents and twins that only the panda's own record names. One that is not published is left out.
  const namedPromise = Promise.all(
    namedRelatives(panda).map(async (item) => {
      const relative =
        relatives.find((other) => other.canonicalSlug === item.reference) ??
        (await loadPandaDetail(item.reference).then((found) => found.panda, () => null));
      return relative ? [{ ...item, panda: relative }] : [];
    }),
  ).then((found) => found.flat());
  const coversPromise = namedPromise.then((named) =>
    loadPandaCovers([...relatives, ...named.map((item) => item.panda)].map((relative) => relative.pandaId)),
  );
  const [places, lineage, institutions, named, covers] = await Promise.all([
    placesPromise,
    lineagePromise,
    institutionsPromise,
    namedPromise,
    coversPromise,
  ]);

  const profile = buildPandaProfile({
    detail,
    places: [...places.values()],
    lineage,
    named,
    relativePhotos: new Map([...covers].flatMap(([id, url]) => (url ? [[id, url] as const] : []))),
    photoUrl: (media) => publicMediaUrl(media.objectKey),
    locale: "zh",
    displayName,
  });
  const institutionSlugs = new Map(institutions.map((institution) => [institution.institutionId, institution.slug]));
  return {
    ...profile,
    photos: photosOf(detail.media, detail.evidence),
    memories: memoriesOn({
      today: localToday(),
      pandas: [
        { id: profile.id, slug: profile.slug, name: profile.name, birthDate: profile.birthDoubt ? null : profile.birthDate, deceased: profile.status === "deceased" },
      ],
      events: detail.events,
      residencies: detail.residencies,
      places: memoryPlaces(places),
      pandaId: profile.id,
      includeDeceased: true,
    }),
    venues: Object.fromEntries(
      [...places.values()].flatMap((place) => {
        const venue = place.institutionId ? institutionSlugs.get(place.institutionId) : undefined;
        return venue ? [[place.slug, venue]] : [];
      }),
    ),
  };
}
