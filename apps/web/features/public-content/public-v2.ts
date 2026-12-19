import "server-only";

import type { components } from "@zhipanda/api-client";
import { cache } from "react";

export type { PublicCoverage } from "@/features/public-content/public-release";

import type {
  PublicAtlasDataset,
  PublicContentEnvelope,
  PublicCoverage,
  PublicLineageDataset,
  PublicPlaceRecord,
  PublicProfileRecord,
} from "@/features/public-content/public-release";
import { findPlaceByReference } from "@/features/public-content/place-reference";
import type { MomentQuery, PublicMomentOccurrence } from "@/features/public-experiences/moments";
import type { PublicLocale } from "@/lib/locales";
import { publicMediaUrl } from "@/lib/media/public-media";
import { readPublicResource, requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";
import type {
  PandaDetail,
  PandaLineageRelationship,
  PandaListItem,
  PublicFamilyStoryRecord,
  PandaLineageResponse,
  PublicFacilitySummary,
  PublicInstitutionSummary,
  PublicParentageAssertionSummary,
  PublicPlaceSummary,
  PublicSourceSummary,
} from "@/lib/types";

type V2Release = components["schemas"]["PublicReadReleaseDto"];
type V2Panda = components["schemas"]["PublicPandaSummaryDto"];
type V2Place = components["schemas"]["PublicPlaceSummaryDto"];
type V2Residency = components["schemas"]["PublicResidencySummaryDto"];
type V2Event = components["schemas"]["PublicLifeEventSummaryDto"];
type V2Lineage = components["schemas"]["PublicLineageSummaryDto"];
type V2Evidence = components["schemas"]["PublicEvidenceSummaryDto"];
type V2Media = components["schemas"]["PublicMediaSummaryDto"];
export type V2Institution = components["schemas"]["PublicInstitutionSummaryDto"];
export type V2InstitutionPlace = components["schemas"]["PublicPlaceSummaryDto"];

interface V2CoreDataset {
  release: V2Release;
  pandas: V2Panda[];
  places: V2Place[];
  residencies: V2Residency[];
  events: V2Event[];
  lineage: V2Lineage[];
}

export interface V2MomentDataset {
  release: V2Release;
  pandas: PandaDetail[];
  places: PublicPlaceSummary[];
  sourceEvents: PublicMomentOccurrence[];
}

export interface V2MomentQuery extends MomentQuery {
  location?: string;
}


function factFor(panda: V2Panda, ...fieldKeys: string[]) {
  const wanted = new Set(fieldKeys);
  return panda.facts.find((fact) => wanted.has(fact.fieldKey));
}

function textFact(panda: V2Panda, ...fieldKeys: string[]): string | null {
  const value = factFor(panda, ...fieldKeys)?.value;
  return typeof value === "string" && value.trim() ? value : null;
}

function primaryName(panda: V2Panda, locale: "zh" | "en"): string | null {
  const languageMatches = locale === "zh"
    ? new Set(["zh", "zh-CN", "zh-Hans", "zh-Hant"])
    : new Set(["en", "en-US", "en-GB"]);
  return panda.names.find((name) => name.isPrimary && languageMatches.has(name.languageTag))?.value
    ?? panda.names.find((name) => languageMatches.has(name.languageTag))?.value
    ?? null;
}

function pandaSex(panda: V2Panda): PandaDetail["gender"] {
  const value = textFact(panda, "identity.sex", "sex")?.toLocaleLowerCase();
  if (value === "male" || value === "female") return value;
  return "unknown";
}

function pandaStatus(panda: V2Panda): PandaDetail["status"] {
  const value = textFact(panda, "life_status", "identity.life_status", "status")?.toLocaleLowerCase();
  if (value === "alive" || value === "deceased" || value === "unknown") return value;
  return textFact(panda, "identity.death_date", "death_date") ? "deceased" : "unknown";
}

function placeNames(place: V2Place) {
  return [
    ...(place.nameZh ? [{ language: "zh-Hans", value: place.nameZh, kind: "official" }] : []),
    ...(place.nameEn ? [{ language: "en", value: place.nameEn, kind: "official" }] : []),
  ];
}

function mapPlace(place: V2Place): PublicPlaceSummary {
  return {
    id: place.placeId,
    canonical_slug: place.slug,
    legacy_slugs: [],
    names: placeNames(place),
    country_code: place.countryCode ?? null,
    locality: place.region ?? null,
    precision: place.region ? "locality" : "country",
    place_type: place.placeType,
    facility_ids: [place.placeId],
    institution_ids: place.institutionId ? [place.institutionId] : [],
    source_ids: [],
    last_verified_at: null,
    revision_summaries: [],
  };
}

function mapFacility(place: V2Place): PublicFacilitySummary {
  return {
    id: place.placeId,
    canonical_slug: place.slug,
    legacy_slugs: [],
    names: placeNames(place),
    institution_type: place.placeType,
    facility_ids: [place.placeId],
    place_ids: [place.placeId],
    source_ids: [],
    last_verified_at: null,
    revision_summaries: [],
    country_code: place.countryCode ?? null,
    locality: place.region ?? null,
    facility_type: place.placeType,
  };
}

function normalizeResidencyStatus(status: string): PandaDetail["residencies"][number]["status"] {
  if (status === "provisional") return "provisional";
  if (status === "confirmed_country_level") return "confirmed_country_level";
  return "confirmed";
}

function normalizeDatePrecision(value: string | undefined): "day" | "month" | "year" {
  return value === "month" || value === "year" ? value : "day";
}

function normalizeEventType(value: string): PandaDetail["events"][number]["event_type"] {
  const allowed = new Set([
    "birth",
    "arrival",
    "transfer",
    "return",
    "naming",
    "public_debut",
    "selection",
    "announcement",
    "observation",
    "death",
  ]);
  return allowed.has(value)
    ? value as PandaDetail["events"][number]["event_type"]
    : "observation";
}

function normalizeEventStatus(value: string): PandaDetail["events"][number]["event_status"] {
  if (value === "completed" || value === "cancelled" || value === "disputed") return value;
  return "announced";
}

function mapSource(source: V2Evidence): PublicSourceSummary {
  return {
    id: source.sourceId,
    publisher: source.publisher,
    title: source.title,
    url: source.url,
    published_at: source.publishedOn ?? null,
    last_verified_at: source.lastVerifiedOn,
    language: source.languageTag,
    access_state: source.accessState,
    evidence_tier: source.evidenceTier ?? null,
  };
}

function mapMedia(media: V2Media, evidenceById: Map<string, V2Evidence>): PandaDetail["media"][number] {
  const source = media.sourceId ? evidenceById.get(media.sourceId) : undefined;
  return {
    id: media.assetId,
    panda_id: media.pandaId,
    url: publicMediaUrl(media.objectKey),
    source_url: source?.url ?? null,
    rights: media.license ?? media.copyrightText ?? null,
    credit: media.attributionText ?? media.creator ?? null,
    alt_zh: media.title ?? null,
    alt_en: media.title ?? null,
    status: "available",
    sha256: media.contentSha256,
    mime_type: media.mediaType,
    width: null,
    height: null,
    bytes: null,
    derivatives: [],
    source_ids: media.sourceId ? [media.sourceId] : [],
    title: media.title ?? null,
    photographer: media.creator ?? null,
  };
}

function buildPanda(
  panda: V2Panda,
  placesById: Map<string, V2Place>,
  residencies: V2Residency[],
  events: V2Event[],
  lineage: V2Lineage[],
  release: V2Release,
  media: V2Media[] = [],
  evidence: V2Evidence[] = [],
): PandaDetail {
  const pandaResidencies = residencies.filter((item) => item.pandaId === panda.pandaId && item.startOn);
  const currentResidency = pandaResidencies.find((item) => !item.endOn) ?? null;
  const currentPlace = currentResidency ? placesById.get(currentResidency.placeId) ?? null : null;
  const pandaEvents = events.filter((event) => event.participantIds.includes(panda.pandaId) && event.occurredOn);
  const fatherId = lineage.find((item) => item.childId === panda.pandaId && item.parentRole === "father")?.parentId ?? null;
  const motherId = lineage.find((item) => item.childId === panda.pandaId && item.parentRole === "mother")?.parentId ?? null;
  const names = panda.names.map((name) => ({
    value: name.value,
    language: name.languageTag,
    kind: name.nameKind,
    primary: name.isPrimary,
    source_ids: [],
  }));
  const evidenceById = new Map(evidence.map((item) => [item.sourceId, item]));
  const mappedMedia = media.map((item) => mapMedia(item, evidenceById));
  const birthDate = textFact(panda, "identity.birth_date", "birth_date");
  const nameZh = primaryName(panda, "zh") ?? primaryName(panda, "en") ?? panda.canonicalSlug;
  const nameEn = primaryName(panda, "en");
  const currentLocation = currentPlace?.region ?? currentPlace?.countryCode ?? null;

  return {
    id: panda.pandaId,
    slug: panda.canonicalSlug,
    name_zh: nameZh,
    name_en: nameEn,
    gender: pandaSex(panda),
    status: pandaStatus(panda),
    birth_date: birthDate,
    current_location: currentLocation,
    cover_image_url: mappedMedia[0]?.url ?? null,
    search_terms: [panda.canonicalSlug, ...panda.legacySlugs, ...panda.names.map((name) => name.value)],
    intro: null,
    birthplace: null,
    tags: [],
    father_id: fatherId,
    mother_id: motherId,
    habitats: [],
    media: mappedMedia,
    identity: {
      stable_id: panda.pandaId,
      canonical_slug: panda.canonicalSlug,
      names,
      aliases: names.filter((name) => !name.primary),
      legacy_slugs: panda.legacySlugs.map((value) => ({ value, source_ids: [] })),
      external_identifiers: [],
    },
    conclusions: panda.facts.map((fact) => ({
      field: fact.fieldKey.startsWith("identity.") ? fact.fieldKey.slice("identity.".length) : fact.fieldKey,
      value: fact.value ?? null,
      status: fact.status === "provisional" || fact.status === "disputed" ? fact.status : "confirmed",
      last_verified_at: fact.lastVerifiedOn,
      assertion_ids: [],
      source_ids: [],
      candidate_values: [],
      superseded_values: [],
    })),
    sources: evidence.map(mapSource),
    current_place: currentResidency
      ? {
          facility_id: currentResidency.placeId,
          coarse_location: currentLocation,
          status: normalizeResidencyStatus(currentResidency.status),
          last_verified_at: null,
        }
      : null,
    residencies: pandaResidencies.map((residency) => {
      const place = placesById.get(residency.placeId);
      return {
        id: residency.residencyId,
        facility_id: residency.placeId,
        coarse_location: place?.region ?? place?.countryCode ?? null,
        status: normalizeResidencyStatus(residency.status),
        last_verified_at: null,
        residency_type: residency.residencyType as PandaDetail["residencies"][number]["residency_type"],
        start_date: residency.startOn!,
        start_precision: normalizeDatePrecision(residency.startPrecision),
        end_date: residency.endOn ?? null,
        end_precision: residency.endOn ? normalizeDatePrecision(residency.endPrecision) : null,
        source_ids: residency.sourceIds,
      };
    }),
    events: pandaEvents.map((event) => ({
      id: event.eventId,
      event_type: normalizeEventType(event.eventType),
      event_status: normalizeEventStatus(event.eventStatus),
      event_date: event.occurredOn!,
      event_date_precision: normalizeDatePrecision(event.occurredPrecision),
      participants: event.participantIds,
      from_facility_id: event.fromPlaceId ?? null,
      from_coarse_location: event.fromPlaceId
        ? placesById.get(event.fromPlaceId)?.region ?? placesById.get(event.fromPlaceId)?.countryCode ?? null
        : null,
      to_facility_id: event.toPlaceId ?? null,
      to_coarse_location: event.toPlaceId
        ? placesById.get(event.toPlaceId)?.region ?? placesById.get(event.toPlaceId)?.countryCode ?? null
        : null,
      source_ids: event.sourceIds,
      changes_current_residency: ["arrival", "transfer", "return"].includes(event.eventType),
    })),
    record_tier: null,
    localized_content: [],
    media_release: {
      license_state: mappedMedia.length ? "licensed" : "no_licensed_media",
      display_mode: mappedMedia.length ? "gallery" : "designed_empty_state",
      source_ids: [...new Set(mappedMedia.flatMap((item) => item.source_ids))],
    },
    public_revision: {
      data_version: release.version,
      public_schema_version: "v2",
      summaries: [],
    },
  };
}

function buildRelationships(
  nodes: PandaLineageResponse["nodes"],
  assertions: V2Lineage[],
): PandaLineageRelationship[] {
  const nodeIds = new Set(nodes.map((node) => node.id));
  const parentsByChild = new Map<string, string[]>();
  const childrenByParent = new Map<string, string[]>();
  for (const assertion of assertions) {
    if (!nodeIds.has(assertion.childId) || !nodeIds.has(assertion.parentId)) continue;
    parentsByChild.set(assertion.childId, [...(parentsByChild.get(assertion.childId) ?? []), assertion.parentId]);
    childrenByParent.set(assertion.parentId, [...(childrenByParent.get(assertion.parentId) ?? []), assertion.childId]);
  }
  const relationships = new Map<string, PandaLineageRelationship>();
  const add = (relationship: PandaLineageRelationship) => {
    const key = `${relationship.subject_id}:${relationship.kind}:${relationship.related_id}`;
    if (!relationships.has(key)) relationships.set(key, relationship);
  };
  for (const subject of nodes) {
    const parents = parentsByChild.get(subject.id) ?? [];
    const children = childrenByParent.get(subject.id) ?? [];
    for (const parentId of parents) {
      add({ subject_id: subject.id, related_id: parentId, kind: "parent", path: [subject.id, parentId] });
      for (const siblingId of childrenByParent.get(parentId) ?? []) {
        if (siblingId !== subject.id) add({ subject_id: subject.id, related_id: siblingId, kind: "sibling", path: [subject.id, parentId, siblingId] });
      }
      for (const grandparentId of parentsByChild.get(parentId) ?? []) {
        add({ subject_id: subject.id, related_id: grandparentId, kind: "grandparent", path: [subject.id, parentId, grandparentId] });
      }
    }
    for (const childId of children) add({ subject_id: subject.id, related_id: childId, kind: "child", path: [subject.id, childId] });
  }
  return [...relationships.values()];
}

function parentageAssertions(lineage: V2Lineage[]): PublicParentageAssertionSummary[] {
  return lineage.map((item) => ({
    id: item.assertionId,
    child_id: item.childId,
    parent_id: item.parentId,
    role: item.parentRole,
    status: "confirmed",
    source_ids: item.sourceIds,
  }));
}

function localeDelivery(pandas: V2Panda[], locale: PublicLocale) {
  const hasZh = pandas.some((panda) => Boolean(primaryName(panda, "zh")));
  const hasEn = pandas.some((panda) => Boolean(primaryName(panda, "en")));
  return {
    requested: locale,
    available: [
      ...(hasZh ? ["zh" as const] : []),
      ...(hasEn ? ["en" as const] : []),
    ],
    translation: locale === "zh" ? (hasZh ? "reviewed" as const : "missing" as const) : (hasEn ? "reviewed" as const : "missing" as const),
  };
}

function v2Envelope<T>(
  data: T,
  release: V2Release,
  pandas: V2Panda[],
  coverage: PublicCoverage,
  locale: PublicLocale,
  sources: PublicSourceSummary[] = [],
): PublicContentEnvelope<T> {
  const verified = pandas.flatMap((panda) => panda.facts.map((fact) => fact.lastVerifiedOn)).sort().at(-1) ?? null;
  return {
    data,
    release: { id: release.version, schemaVersion: "v2" },
    delivery: { state: "live", label: "generated-v2-public-read", lastSuccessfulAt: verified },
    coverage,
    locale: localeDelivery(pandas, locale),
    sources,
  };
}

const loadCore = cache(async (): Promise<V2CoreDataset> => {
  const client = createServerV2Client();
  const [pandas, places, residencies, events, lineage] = await Promise.all([
    settlePublicRead(client.GET("/api/v2/pandas")),
    settlePublicRead(client.GET("/api/v2/places")),
    settlePublicRead(client.GET("/api/v2/residencies")),
    settlePublicRead(client.GET("/api/v2/life-events")),
    settlePublicRead(client.GET("/api/v2/lineage")),
  ]);
  return {
    release: requirePublicCollection(pandas).release,
    pandas: requirePublicCollection(pandas).items,
    places: requirePublicCollection(places).items,
    residencies: requirePublicCollection(residencies).items,
    events: requirePublicCollection(events).items,
    lineage: requirePublicCollection(lineage).items,
  };
});

function buildCorePandas(core: V2CoreDataset, pandaIds?: ReadonlySet<string>): PandaDetail[] {
  const placesById = new Map(core.places.map((place) => [place.placeId, place]));
  const pandas = pandaIds ? core.pandas.filter((panda) => pandaIds.has(panda.pandaId)) : core.pandas;
  return pandas.map((panda) => buildPanda(
    panda,
    placesById,
    core.residencies,
    core.events,
    core.lineage,
    core.release,
  ));
}

export const loadV2PublicAtlasDataset = cache(async (locale: PublicLocale): Promise<PublicContentEnvelope<PublicAtlasDataset>> => {
  const core = await loadCore();
  const pandas = buildCorePandas(core);
  const places = core.places.map(mapPlace);
  return v2Envelope(
    { pandas, facilities: core.places.map(mapFacility), institutions: [] as PublicInstitutionSummary[], places },
    core.release,
    core.pandas,
    { state: "complete", scope: "canonical V2 public pandas, places, residencies, life events, and lineage" },
    locale,
  );
});

export interface V2PublicPandaListItem extends PandaListItem {
  legacy_slugs: string[];
  current_place: V2Panda["currentPlace"] | null;
}

export interface V2PublicPandaList {
  release: V2Release;
  pandas: V2PublicPandaListItem[];
  lastVerifiedAt: string | null;
  availableLocales: PublicLocale[];
}

export interface V2PublicPlaceList {
  release: V2Release;
  places: PublicPlaceSummary[];
}

function mapPandaListItem(panda: V2Panda): V2PublicPandaListItem {
  const nameZh = primaryName(panda, "zh") ?? primaryName(panda, "en") ?? panda.canonicalSlug;
  const nameEn = primaryName(panda, "en");
  const currentPlace = panda.currentPlace ?? null;
  return {
    id: panda.pandaId,
    slug: panda.canonicalSlug,
    legacy_slugs: panda.legacySlugs,
    name_zh: nameZh,
    name_en: nameEn,
    gender: pandaSex(panda),
    status: pandaStatus(panda),
    birth_date: textFact(panda, "identity.birth_date", "birth_date"),
    current_location: currentPlace?.region ?? currentPlace?.countryCode ?? null,
    current_place: currentPlace,
    cover_image_url: null,
    search_terms: [panda.canonicalSlug, ...panda.legacySlugs, ...panda.names.map((name) => name.value)],
  };
}

export const loadV2PublicPandaList = cache(async (): Promise<V2PublicPandaList> => {
  const pandasCollection = requirePublicCollection(
    await settlePublicRead(createServerV2Client().GET("/api/v2/pandas")),
  );
  const rawPandas = pandasCollection.items;
  const lastVerifiedAt = rawPandas.flatMap((panda) => panda.facts.map((fact) => fact.lastVerifiedOn)).sort().at(-1) ?? null;
  const hasZh = rawPandas.some((panda) => Boolean(primaryName(panda, "zh")));
  const hasEn = rawPandas.some((panda) => Boolean(primaryName(panda, "en")));
  const availableLocales: PublicLocale[] = [
    ...(hasZh ? ["zh" as const] : []),
    ...(hasEn ? ["en" as const] : []),
  ];
  return {
    release: pandasCollection.release,
    pandas: rawPandas.map(mapPandaListItem),
    lastVerifiedAt,
    availableLocales,
  };
});

export function v2PandaListEnvelope(
  list: V2PublicPandaList,
  locale: PublicLocale,
): PublicContentEnvelope<{ pandas: V2PublicPandaListItem[] }> {
  const hasRequested = list.availableLocales.includes(locale);
  return {
    data: { pandas: list.pandas },
    release: { id: list.release.version, schemaVersion: "v2" },
    delivery: { state: "live", label: "generated-v2-public-read", lastSuccessfulAt: list.lastVerifiedAt },
    coverage: { state: "complete", scope: "canonical V2 public pandas" },
    locale: {
      requested: locale,
      available: list.availableLocales,
      translation: hasRequested ? "reviewed" : "missing",
    },
    sources: [],
  };
}

export const loadV2PublicPlaceList = cache(async (): Promise<V2PublicPlaceList> => {
  const placesCollection = requirePublicCollection(
    await settlePublicRead(createServerV2Client().GET("/api/v2/places")),
  );
  return {
    release: placesCollection.release,
    places: placesCollection.items.map(mapPlace),
  };
});

export interface V2SiteSearchIndex {
  pandas: { id: string; slug: string; nameZh: string; nameEn: string | null; birthYear: string | null }[];
  places: { id: string; slug: string; nameZh: string | null; nameEn: string | null; region: string | null }[];
}

// Names only, for the site-wide navigation search: two list reads instead of the full atlas dataset.
export const loadV2SiteSearchIndex = cache(async (): Promise<V2SiteSearchIndex> => {
  const client = createServerV2Client();
  const optional = { mark: false } as const;
  const [pandasResult, placesResult] = await Promise.all([
    settlePublicRead(client.GET("/api/v2/pandas"), optional),
    settlePublicRead(client.GET("/api/v2/places"), optional),
  ]);
  const pandas = requirePublicCollection(pandasResult, optional);
  const places = requirePublicCollection(placesResult, optional);
  return {
    pandas: pandas.items.map((panda) => ({
      id: panda.pandaId,
      slug: panda.canonicalSlug,
      nameZh: primaryName(panda, "zh") ?? primaryName(panda, "en") ?? panda.canonicalSlug,
      nameEn: primaryName(panda, "en"),
      birthYear: textFact(panda, "identity.birth_date", "birth_date")?.slice(0, 4) ?? null,
    })),
    places: places.items.map((place) => ({
      id: place.placeId,
      slug: place.slug,
      nameZh: place.nameZh ?? null,
      nameEn: place.nameEn ?? null,
      region: place.region ?? null,
    })),
  };
});

// The first published photo of each panda, for pages that show a handful of pandas from the list.
const loadPandaCoversByKey = cache(async (idsKey: string): Promise<Map<string, PandaDetail["media"][number]>> => {
  const result = await settlePublicRead(createServerV2Client().GET("/api/v2/panda-covers", {
    params: { query: { ids: idsKey } },
  }));
  const covers = requirePublicCollection(result);
  return new Map(covers.items.map((media) => [media.pandaId, mapMedia(media, new Map())]));
});

export function loadV2PandaCovers(pandaIds: readonly string[]): Promise<Map<string, PandaDetail["media"][number]>> {
  const idsKey = [...new Set(pandaIds)].sort().join(",");
  if (idsKey === "") return Promise.resolve(new Map());
  return loadPandaCoversByKey(idsKey);
}

export interface PandaCoverMedia {
  src: string;
  alt: string;
  credit: string | null;
  rights: string | null;
}

// The display fields of a panda cover; fallbackAlt is used when the asset carries no alt text.
export function pandaCoverMedia(
  asset: PandaDetail["media"][number],
  fallbackAlt: string,
  locale: PublicLocale,
): PandaCoverMedia | null {
  if (!asset.url) return null;
  return {
    src: asset.url,
    alt: (locale === "zh" ? asset.alt_zh ?? asset.alt_en : asset.alt_en ?? asset.alt_zh) ?? fallbackAlt,
    credit: asset.credit ?? asset.photographer ?? null,
    rights: asset.rights,
  };
}

export const loadV2PublicLineageDataset = cache(async (locale: PublicLocale): Promise<PublicContentEnvelope<PublicLineageDataset>> => {
  const core = await loadCore();
  const pandas = buildCorePandas(core);
  return v2Envelope(
    { nodes: pandas, parentageAssertions: parentageAssertions(core.lineage) },
    core.release,
    core.pandas,
    { state: "complete", scope: "canonical V2 public lineage assertions and panda identities" },
    locale,
  );
});

export const loadV2PublicPandaProfile = cache(async (
  input: string,
  locale: PublicLocale,
): Promise<PublicContentEnvelope<PublicProfileRecord> | null> => {
  // Panda-scoped reads only: the detail resolves canonical/legacy slugs and IDs, and carries the
  // relatives the family sections need, so the full panda list is never loaded here (#531).
  const client = createServerV2Client();
  const [detailResult, placesResult, lineageResult] = await Promise.all([
    settlePublicRead(client.GET("/api/v2/pandas/{slug}", { params: { path: { slug: input.trim() } } })),
    settlePublicRead(client.GET("/api/v2/places")),
    settlePublicRead(client.GET("/api/v2/lineage")),
  ]);
  const places = requirePublicCollection(placesResult);
  const lineageItems = requirePublicCollection(lineageResult).items;
  const detail = readPublicResource(detailResult);
  if (!detail) return null;
  const familyPandas = [detail.panda, ...detail.relatives];
  const placesById = new Map(places.items.map((place) => [place.placeId, place]));
  const panda = buildPanda(
    detail.panda,
    placesById,
    detail.residencies,
    detail.events,
    lineageItems,
    detail.release,
    detail.media,
    detail.evidence,
  );
  const allNodes = familyPandas.map((item) => buildPanda(
    item,
    placesById,
    [],
    [],
    lineageItems,
    detail.release,
  ));
  const edges = lineageItems.map((item) => ({ parent_id: item.parentId, child_id: item.childId }));
  const lineage: PandaLineageResponse = {
    focus_id: panda.id,
    nodes: allNodes,
    edges,
    relationships: buildRelationships(allNodes, lineageItems),
    meta: { ancestor_depth: 8, descendant_depth: 8 },
  };
  const sources = detail.evidence.map(mapSource);
  return v2Envelope(
    {
      panda,
      institutions: [],
      places: places.items.map(mapPlace),
      facilities: places.items.map(mapFacility),
      lineage,
      parentageAssertions: parentageAssertions(lineageItems),
    },
    detail.release,
    familyPandas,
    { state: "complete", scope: "canonical V2 public panda profile, lineage, residencies, life events, media, and evidence" },
    locale,
    sources,
  );
});

export const resolveV2PublicPlaceReference = cache(async (input: string): Promise<{ id: string; slug: string } | null> => {
  const places = requirePublicCollection(await settlePublicRead(createServerV2Client().GET("/api/v2/places")));
  // A merged duplicate's old slug finds the place it was merged into; the page then redirects.
  const place = findPlaceByReference(places.items, input);
  return place ? { id: place.placeId, slug: place.slug } : null;
});

export const loadV2PublicPlace = cache(async (
  input: string,
  locale: PublicLocale,
): Promise<PublicContentEnvelope<PublicPlaceRecord> | null> => {
  const client = createServerV2Client();
  const [placesResult, pandasResult, residenciesResult, eventsResult] = await Promise.all([
    settlePublicRead(client.GET("/api/v2/places")),
    settlePublicRead(client.GET("/api/v2/pandas")),
    settlePublicRead(client.GET("/api/v2/residencies")),
    settlePublicRead(client.GET("/api/v2/life-events")),
  ]);
  const placesCollection = requirePublicCollection(placesResult);
  const pandasCollection = requirePublicCollection(pandasResult);
  const residencies = requirePublicCollection(residenciesResult).items;
  const events = requirePublicCollection(eventsResult).items;
  const place = findPlaceByReference(placesCollection.items, input);
  if (!place) return null;
  const placeResidencies = residencies.filter((item) => item.placeId === place.placeId && item.startOn);
  const placeEvents = events.filter(
    (event) => (event.fromPlaceId === place.placeId || event.toPlaceId === place.placeId) && event.occurredOn,
  );
  const linkedPandaIds = new Set<string>();
  for (const residency of placeResidencies) linkedPandaIds.add(residency.pandaId);
  for (const event of placeEvents) {
    for (const participantId of event.participantIds) linkedPandaIds.add(participantId);
  }
  const placesById = new Map(placesCollection.items.map((item) => [item.placeId, item]));
  const pandas = pandasCollection.items
    .filter((panda) => linkedPandaIds.has(panda.pandaId))
    .map((panda) => buildPanda(
      panda,
      placesById,
      placeResidencies,
      placeEvents,
      [],
      pandasCollection.release,
    ));
  return v2Envelope(
    { place: mapPlace(place), institutions: [], pandas },
    pandasCollection.release,
    pandasCollection.items,
    { state: "partial", scope: "canonical V2 public place identity, panda residencies, and life events; institution detail is not published by V2" },
    locale,
  );
});

export interface PublicInstitutionRecord {
  institution: V2Institution;
  /** The institution's facilities, each with its visit guide when one is published. */
  places: V2InstitutionPlace[];
  /** Pandas that have lived at any of the facilities, with their residencies. */
  pandas: PandaDetail[];
}

export const loadV2PublicInstitution = cache(async (
  slug: string,
  locale: PublicLocale,
): Promise<PublicContentEnvelope<PublicInstitutionRecord> | null> => {
  const detailResult = await settlePublicRead(
    createServerV2Client().GET("/api/v2/institutions/{slug}", { params: { path: { slug: slug.trim() } } }),
  );
  const detail = readPublicResource(detailResult);
  if (!detail) return null;
  const allPandas = [...detail.residents, ...detail.former.map((item) => item.panda)];
  const placesById = new Map(detail.places.map((place) => [place.placeId, place]));
  const fallbackPlaceId = detail.places[0]?.placeId ?? "";
  const stays: V2Residency[] = detail.stays.map((stay, index) => ({
    residencyId: `${stay.pandaId}:${stay.placeId ?? fallbackPlaceId}:${stay.startOn ?? ""}:${index}`,
    pandaId: stay.pandaId,
    placeId: stay.placeId ?? fallbackPlaceId,
    residencyType: "managed_care",
    ...(stay.startOn ? { startOn: stay.startOn } : {}),
    startPrecision: "day",
    ...(stay.endOn ? { endOn: stay.endOn, endPrecision: "day" } : {}),
    status: "confirmed",
    sourceIds: [],
  }));
  const pandas = allPandas.map((panda) => buildPanda(
    panda,
    placesById,
    stays,
    [],
    [],
    detail.release,
  ));
  return v2Envelope(
    { institution: detail.institution, places: detail.places, pandas },
    detail.release,
    allPandas,
    { state: "complete", scope: "canonical V2 institution profile, facility visit guides, and panda residencies" },
    locale,
  );
});

export interface PublicMapEntry {
  /** An institution, or a place that belongs to none. */
  kind: "institution" | "place";
  id: string;
  slug: string;
  nameZh: string | null;
  nameEn: string | null;
  countryCode: string | null;
  region: string | null;
  /** Map points of the entry's places that publish coordinates. */
  points: Array<{ longitude: number; latitude: number }>;
  /** Pandas living here now, oldest stay first. */
  residents: PandaDetail[];
}

/**
 * Every institution and every other mappable place, for the panda map. Coarse locations are left
 * out: they mark a country or region a record could not narrow down, not somewhere to visit.
 */
export const loadV2PublicMapOverview = cache(async (
  locale: PublicLocale,
): Promise<PublicContentEnvelope<{ entries: PublicMapEntry[] }>> => {
  const [core, institutionsResult] = await Promise.all([
    loadCore(),
    settlePublicRead(createServerV2Client().GET("/api/v2/institutions")),
  ]);
  const institutions = requirePublicCollection(institutionsResult);
  const pandas = buildCorePandas(core);
  const residentsAt = (placeIds: ReadonlySet<string>) => pandas
    .filter((panda) => panda.current_place?.facility_id && placeIds.has(panda.current_place.facility_id))
    .sort((left, right) => {
      const since = (panda: PandaDetail) => panda.residencies.find((item) => item.end_date === null)?.start_date ?? "";
      return since(left).localeCompare(since(right));
    });
  const pointsOf = (places: V2Place[]) => places.flatMap((place) =>
    typeof place.longitude === "number" && typeof place.latitude === "number"
      ? [{ longitude: place.longitude, latitude: place.latitude }]
      : []);
  const places = core.places.filter((place) => place.placeType !== "coarse_location");
  const knownInstitutions = new Set(institutions.items.map((item) => item.institutionId));
  const entries: PublicMapEntry[] = institutions.items.map((institution) => {
    const own = places.filter((place) => place.institutionId === institution.institutionId);
    const regions = [...new Set(own.map((place) => place.region).filter((region): region is string => Boolean(region)))];
    return {
      kind: "institution" as const,
      id: institution.institutionId,
      slug: institution.slug,
      nameZh: institution.nameZh ?? null,
      nameEn: institution.nameEn ?? null,
      countryCode: institution.countryCode ?? own[0]?.countryCode ?? null,
      region: regions.length === 1 ? regions[0] ?? null : null,
      points: pointsOf(own),
      residents: residentsAt(new Set(own.map((place) => place.placeId))),
    };
  });
  for (const place of places) {
    if (place.institutionId && knownInstitutions.has(place.institutionId)) continue;
    entries.push({
      kind: "place",
      id: place.placeId,
      slug: place.slug,
      nameZh: place.nameZh ?? null,
      nameEn: place.nameEn ?? null,
      countryCode: place.countryCode ?? null,
      region: place.region ?? null,
      points: pointsOf([place]),
      residents: residentsAt(new Set([place.placeId])),
    });
  }
  return v2Envelope(
    { entries },
    core.release,
    core.pandas,
    { state: "complete", scope: "canonical V2 institutions, places with published coordinates, and current residencies" },
    locale,
  );
});

export const loadV2PublicInstitutionSlugs = cache(async (): Promise<string[]> => {
  const institutions = requirePublicCollection(await settlePublicRead(createServerV2Client().GET("/api/v2/institutions")));
  return institutions.items.map((item) => item.slug);
});

const loadV2PlacesAndInstitutions = cache(async () => {
  const client = createServerV2Client();
  const [placesResult, institutionsResult] = await Promise.all([
    settlePublicRead(client.GET("/api/v2/places")),
    settlePublicRead(client.GET("/api/v2/institutions")),
  ]);
  return {
    places: requirePublicCollection(placesResult).items,
    institutions: requirePublicCollection(institutionsResult).items,
  };
});

function institutionSlugForPlace(place: V2InstitutionPlace, institutions: readonly V2Institution[]): string | null {
  if (!place.institutionId || place.placeType !== "facility") return null;
  return institutions.find((item) => item.institutionId === place.institutionId)?.slug ?? null;
}

/** The institution page that replaces a facility's place page, when the facility belongs to one. */
export const resolveV2InstitutionSlugForPlace = cache(async (placeId: string): Promise<string | null> => {
  const { places, institutions } = await loadV2PlacesAndInstitutions();
  const place = places.find((item) => item.placeId === placeId);
  return place ? institutionSlugForPlace(place, institutions) : null;
});

/** Slugs of places that render their own page instead of redirecting to an institution. */
export const loadV2PublicPlaceSlugs = cache(async (): Promise<string[]> => {
  const { places, institutions } = await loadV2PlacesAndInstitutions();
  return places.filter((place) => !institutionSlugForPlace(place, institutions)).map((place) => place.slug);
});

function sourceOccurrence(event: PandaDetail["events"][number], pandasById: Map<string, PandaDetail>): PublicMomentOccurrence {
  return {
    id: event.id,
    occurrenceKind: "source_event",
    eventType: event.event_type,
    eventStatus: event.event_status,
    occurrenceDate: event.event_date,
    sourceEventId: event.id,
    anniversaryYear: null,
    participants: event.participants.map((id) => pandasById.get(id)).filter((panda): panda is PandaDetail => Boolean(panda)),
    sourceIds: event.source_ids,
    fromFacilityId: event.from_facility_id,
    fromCoarseLocation: event.from_coarse_location,
    toFacilityId: event.to_facility_id,
    toCoarseLocation: event.to_coarse_location,
  };
}

function anniversaryOccurrence(
  occurrence: PublicMomentOccurrence,
  targetYear: number,
): PublicMomentOccurrence | null {
  if (occurrence.eventType !== "birth") return null;
  const sourceDate = new Date(`${occurrence.occurrenceDate}T00:00:00Z`);
  if (targetYear <= sourceDate.getUTCFullYear()) return null;
  const month = sourceDate.getUTCMonth();
  const day = sourceDate.getUTCDate();
  const candidate = new Date(Date.UTC(targetYear, month, day));
  const occurrenceDate = candidate.getUTCMonth() === month ? candidate.toISOString().slice(0, 10) : `${targetYear}-02-28`;
  return {
    ...occurrence,
    id: `anniversary:${occurrence.id}:${targetYear}`,
    occurrenceKind: "derived_anniversary",
    eventType: "birth_anniversary",
    eventStatus: "derived",
    occurrenceDate,
    anniversaryYear: targetYear,
  };
}

export async function loadV2PublicMomentDataset(): Promise<V2MomentDataset> {
  const core = await loadCore();
  const pandas = buildCorePandas(core);
  const pandasById = new Map(pandas.map((panda) => [panda.id, panda]));
  const eventMap = new Map<string, PandaDetail["events"][number]>();
  for (const panda of pandas) for (const event of panda.events) eventMap.set(event.id, event);
  return {
    release: core.release,
    pandas,
    places: core.places.map(mapPlace),
    sourceEvents: [...eventMap.values()].map((event) => sourceOccurrence(event, pandasById)),
  };
}

export interface V2FamilyStoryRecord {
  members: PandaDetail[];
  events: PublicMomentOccurrence[];
  assertions: PublicParentageAssertionSummary[];
  sources: PublicSourceSummary[];
}

// Curated family stories reference V2 pandas, events, parentage assertions and evidence by ID;
// a reference the active release does not publish is left out.
export async function loadV2FamilyStoryMembers(
  stories: PublicFamilyStoryRecord[],
): Promise<Map<string, PandaDetail[]>> {
  const core = await loadCore();
  const pandasById = new Map(
    buildCorePandas(core, new Set(stories.flatMap((story) => story.member_ids))).map((panda) => [panda.id, panda]),
  );
  return new Map(stories.map((story) => [
    story.id,
    story.member_ids.flatMap((id) => pandasById.get(id) ?? []),
  ]));
}

export interface V2PublicSearchDataset {
  pandas: PandaDetail[];
  facilities: PublicFacilitySummary[];
  familyMembers: Map<string, PandaDetail[]>;
}

// One core read feeds every search kind; family stories reference V2 pandas by ID.
export async function loadV2PublicSearchDataset(
  stories: PublicFamilyStoryRecord[],
): Promise<V2PublicSearchDataset> {
  const core = await loadCore();
  const pandas = buildCorePandas(core);
  const pandasById = new Map(pandas.map((panda) => [panda.id, panda]));
  return {
    pandas,
    facilities: core.places.map(mapFacility),
    familyMembers: new Map(stories.map((story) => [
      story.id,
      story.member_ids.flatMap((id) => pandasById.get(id) ?? []),
    ])),
  };
}

export async function loadV2FamilyStory(story: PublicFamilyStoryRecord): Promise<V2FamilyStoryRecord | null> {
  const client = createServerV2Client();
  const [core, evidence] = await Promise.all([
    loadCore(),
    Promise.all(story.source_ids.map(async (sourceId) =>
      readPublicResource(await settlePublicRead(
        client.GET("/api/v2/evidence/{sourceId}", { params: { path: { sourceId } } }),
      )))),
  ]);
  const eventIds = new Set(story.chapters.flatMap((chapter) => chapter.event_ids));
  const pandaIds = new Set([
    ...story.member_ids,
    ...core.events.filter((event) => eventIds.has(event.eventId)).flatMap((event) => event.participantIds),
  ]);
  const pandas = buildCorePandas(core, pandaIds);
  const pandasById = new Map(pandas.map((panda) => [panda.id, panda]));
  const events = new Map<string, PandaDetail["events"][number]>();
  for (const panda of pandas) for (const event of panda.events) if (eventIds.has(event.id)) events.set(event.id, event);
  const assertionIds = new Set(story.relationship_assertion_ids);
  return {
    members: story.member_ids.flatMap((id) => pandasById.get(id) ?? []),
    events: [...events.values()]
      .map((event) => sourceOccurrence(event, pandasById))
      .sort((left, right) => left.occurrenceDate.localeCompare(right.occurrenceDate)),
    assertions: parentageAssertions(core.lineage.filter((item) => assertionIds.has(item.assertionId))),
    sources: evidence.flatMap((result) => (result ? [mapSource(result.source)] : [])),
  };
}

function matchesMomentLocation(item: PublicMomentOccurrence, location: string): boolean {
  if (location.startsWith("facility:")) {
    const facilityId = location.slice("facility:".length);
    return item.fromFacilityId === facilityId || item.toFacilityId === facilityId;
  }
  if (location.startsWith("coarse:")) {
    const coarseLocation = location.slice("coarse:".length);
    return item.fromCoarseLocation === coarseLocation || item.toCoarseLocation === coarseLocation;
  }
  return item.fromFacilityId === location
    || item.toFacilityId === location
    || item.fromCoarseLocation === location
    || item.toCoarseLocation === location;
}

export function filterV2PublicMoments(
  dataset: V2MomentDataset,
  query: V2MomentQuery = {},
): PublicMomentOccurrence[] {
  const targetYear = query.year ?? new Date().getUTCFullYear();
  let items = [...dataset.sourceEvents];
  if (query.includeAnniversaries) {
    items.push(
      ...dataset.sourceEvents
        .map((item) => anniversaryOccurrence(item, targetYear))
        .filter((item): item is PublicMomentOccurrence => Boolean(item)),
    );
  }
  if (query.year) items = items.filter((item) => Number(item.occurrenceDate.slice(0, 4)) === query.year);
  if (query.month) items = items.filter((item) => Number(item.occurrenceDate.slice(5, 7)) === query.month);
  if (query.panda) {
    const selected = dataset.pandas.find(
      (panda) => panda.id === query.panda || panda.slug === query.panda || panda.search_terms?.includes(query.panda!),
    );
    items = selected ? items.filter((item) => item.participants.some((participant) => participant.id === selected.id)) : [];
  }
  if (query.eventType) items = items.filter((item) => item.eventType === query.eventType);
  if (query.location) items = items.filter((item) => matchesMomentLocation(item, query.location!));
  items.sort((left, right) => {
    const compared = left.occurrenceDate.localeCompare(right.occurrenceDate) || left.id.localeCompare(right.id);
    return query.sort === "date_desc" ? -compared : compared;
  });
  return items;
}

