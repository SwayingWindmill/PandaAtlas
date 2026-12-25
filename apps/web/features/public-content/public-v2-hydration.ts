import type { components } from "@zhipanda/api-client";

import type { PandaDetail, PublicSourceSummary } from "@/lib/types";

export type V2Release = components["schemas"]["PublicReadReleaseDto"];
export type V2Panda = components["schemas"]["PublicPandaSummaryDto"];
export type V2Place = components["schemas"]["PublicPlaceSummaryDto"];
export type V2Residency = components["schemas"]["PublicResidencySummaryDto"];
export type V2Event = components["schemas"]["PublicLifeEventSummaryDto"];
export type V2Lineage = components["schemas"]["PublicLineageSummaryDto"];
export type V2Evidence = components["schemas"]["PublicEvidenceSummaryDto"];
export type V2Media = components["schemas"]["PublicMediaSummaryDto"];

export interface V2CoreDataset {
  release: V2Release;
  pandas: V2Panda[];
  places: V2Place[];
  residencies: V2Residency[];
  events: V2Event[];
  lineage: V2Lineage[];
}

export interface IndexedLineageParents {
  fatherByChildId: Map<string, string>;
  motherByChildId: Map<string, string>;
}

const ZH_LANGUAGE_TAGS: ReadonlySet<string> = new Set(["zh", "zh-CN", "zh-Hans", "zh-Hant"]);
const EN_LANGUAGE_TAGS: ReadonlySet<string> = new Set(["en", "en-US", "en-GB"]);

const ALLOWED_EVENT_TYPES: ReadonlySet<string> = new Set([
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

const RESIDENCY_CHANGING_EVENT_TYPES: ReadonlySet<string> = new Set([
  "arrival",
  "transfer",
  "return",
]);

export const BIRTH_DATE_FIELD_KEYS: ReadonlySet<string> = new Set(["identity.birth_date", "birth_date"]);
const SEX_FIELD_KEYS: ReadonlySet<string> = new Set(["identity.sex", "sex"]);
const LIFE_STATUS_FIELD_KEYS: ReadonlySet<string> = new Set(["life_status", "identity.life_status", "status"]);
const DEATH_DATE_FIELD_KEYS: ReadonlySet<string> = new Set(["identity.death_date", "death_date"]);

const EMPTY_RESIDENCIES: readonly V2Residency[] = [];
const EMPTY_EVENTS: readonly V2Event[] = [];
export const EMPTY_EVIDENCE_MAP: ReadonlyMap<string, V2Evidence> = new Map();

function identityMediaUrl(objectKey: string): string {
  return objectKey;
}

export function factFor(panda: V2Panda, fieldKeys: ReadonlySet<string>) {
  return panda.facts.find((fact) => fieldKeys.has(fact.fieldKey));
}

export function textFact(panda: V2Panda, fieldKeys: ReadonlySet<string>): string | null {
  const value = factFor(panda, fieldKeys)?.value;
  return typeof value === "string" && value.trim() ? value : null;
}

const HAN = /[\u3400-\u9fff]/u;

/** Some names and facts are written "Latin / 中文". Gives the half that reads in this language. */
export function textInLocale(text: string, locale: "zh" | "en"): string | null {
  // A remark in brackets can hold a "/" of its own: "Ya Guang / 娅光 (Ya Ya / 娅娅 lineage)".
  const parts = text.replace(/\s*\([^()]*(?:\s\/\s[^()]*\)|$)/gu, "").split(/\s+\/\s+/u).map((part) => part.trim()).filter(Boolean);
  return parts.find((part) => HAN.test(part) === (locale === "zh")) ?? null;
}

/** A parent whose own name nobody recorded is stored as "爱乐父系依赖节点"; people say "爱乐的爸爸". */
function readableName(value: string): string {
  return value.replace(/父系依赖节点$/u, "的爸爸").replace(/母系依赖节点$/u, "的妈妈");
}

export function primaryName(panda: V2Panda, locale: "zh" | "en"): string | null {
  const languageMatches = locale === "zh" ? ZH_LANGUAGE_TAGS : EN_LANGUAGE_TAGS;
  let fallback: string | null = null;
  for (const name of panda.names) {
    if (!languageMatches.has(name.languageTag)) continue;
    if (name.isPrimary) return readableName(textInLocale(name.value, locale) ?? name.value);
    if (fallback === null) fallback = name.value;
  }
  return fallback;
}

export function pandaSex(panda: V2Panda): PandaDetail["gender"] {
  const value = textFact(panda, SEX_FIELD_KEYS)?.toLocaleLowerCase();
  if (value === "male" || value === "female") return value;
  return "unknown";
}

export function pandaStatus(panda: V2Panda): PandaDetail["status"] {
  const value = textFact(panda, LIFE_STATUS_FIELD_KEYS)?.toLocaleLowerCase();
  if (value === "alive" || value === "deceased" || value === "unknown") return value;
  return textFact(panda, DEATH_DATE_FIELD_KEYS) ? "deceased" : "unknown";
}

function normalizeResidencyStatus(status: string): PandaDetail["residencies"][number]["status"] {
  if (status === "provisional") return "provisional";
  if (status === "confirmed_country_level") return "confirmed_country_level";
  return "confirmed";
}

function normalizeDatePrecision(value: string | undefined): "day" | "month" | "year" {
  return value === "month" || value === "year" ? value : "day";
}

export function normalizeEventType(value: string): PandaDetail["events"][number]["event_type"] {
  return ALLOWED_EVENT_TYPES.has(value)
    ? value as PandaDetail["events"][number]["event_type"]
    : "observation";
}

function normalizeEventStatus(value: string): PandaDetail["events"][number]["event_status"] {
  if (value === "completed" || value === "cancelled" || value === "disputed") return value;
  return "announced";
}

export function mapSource(source: V2Evidence): PublicSourceSummary {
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

export function mapMedia(
  media: V2Media,
  evidenceById: ReadonlyMap<string, V2Evidence>,
  resolveMediaUrl: (objectKey: string) => string = identityMediaUrl,
): PandaDetail["media"][number] {
  const source = media.sourceId ? evidenceById.get(media.sourceId) : undefined;
  return {
    id: media.assetId,
    panda_id: media.pandaId,
    url: resolveMediaUrl(media.objectKey),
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

export function indexLineageParents(lineage: readonly V2Lineage[]): IndexedLineageParents {
  const fatherByChildId = new Map<string, string>();
  const motherByChildId = new Map<string, string>();
  for (const item of lineage) {
    if (item.parentRole === "father") {
      if (!fatherByChildId.has(item.childId)) fatherByChildId.set(item.childId, item.parentId);
    } else if (item.parentRole === "mother") {
      if (!motherByChildId.has(item.childId)) motherByChildId.set(item.childId, item.parentId);
    }
  }
  return { fatherByChildId, motherByChildId };
}

/** Where the panda lives now. A home with a known first day goes before one without. */
export function currentStay<T extends Pick<V2Residency, "startOn" | "endOn">>(stays: readonly T[]): T | null {
  const open = stays.filter((stay) => !stay.endOn);
  return open.find((stay) => stay.startOn) ?? open[0] ?? null;
}

export function buildPanda(
  panda: V2Panda,
  placesById: ReadonlyMap<string, V2Place>,
  pandaResidencies: readonly V2Residency[],
  pandaEvents: readonly V2Event[],
  fatherId: string | null,
  motherId: string | null,
  release: V2Release,
  media: readonly V2Media[] = [],
  evidence: readonly V2Evidence[] = [],
  resolveMediaUrl: (objectKey: string) => string = identityMediaUrl,
): PandaDetail {
  const currentResidency = currentStay(pandaResidencies);
  const currentPlace = currentResidency ? placesById.get(currentResidency.placeId) ?? null : null;
  const names = panda.names.map((name) => ({
    value: name.value,
    language: name.languageTag,
    kind: name.nameKind,
    primary: name.isPrimary,
    source_ids: [],
  }));
  const mappedMedia = media.length
    ? (() => {
        const evidenceById = evidence.length
          ? new Map(evidence.map((item) => [item.sourceId, item]))
          : EMPTY_EVIDENCE_MAP;
        return media.map((item) => mapMedia(item, evidenceById, resolveMediaUrl));
      })()
    : [];
  const birthDate = textFact(panda, BIRTH_DATE_FIELD_KEYS);
  const nameEn = primaryName(panda, "en");
  const nameZh = primaryName(panda, "zh") ?? nameEn ?? panda.canonicalSlug;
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
    // A home can be known without the day the panda came. It is where the panda lives, but no step in its history.
    residencies: pandaResidencies.filter((residency) => residency.startOn).map((residency) => {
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
    events: pandaEvents.map((event) => {
      const fromPlace = event.fromPlaceId ? placesById.get(event.fromPlaceId) : undefined;
      const toPlace = event.toPlaceId ? placesById.get(event.toPlaceId) : undefined;
      return {
        id: event.eventId,
        event_type: normalizeEventType(event.eventType),
        event_status: normalizeEventStatus(event.eventStatus),
        event_date: event.occurredOn!,
        event_date_precision: normalizeDatePrecision(event.occurredPrecision),
        participants: event.participantIds,
        from_facility_id: event.fromPlaceId ?? null,
        from_coarse_location: fromPlace?.region ?? fromPlace?.countryCode ?? null,
        to_facility_id: event.toPlaceId ?? null,
        to_coarse_location: toPlace?.region ?? toPlace?.countryCode ?? null,
        source_ids: event.sourceIds,
        changes_current_residency: RESIDENCY_CHANGING_EVENT_TYPES.has(event.eventType),
      };
    }),
    record_tier: null,
    localized_content: [],
    media_release: {
      license_state: mappedMedia.length ? "licensed" : "no_licensed_media",
      display_mode: mappedMedia.length ? "gallery" : "designed_empty_state",
      source_ids: mappedMedia.length ? [...new Set(mappedMedia.flatMap((item) => item.source_ids))] : [],
    },
    public_revision: {
      data_version: release.version,
      public_schema_version: "v2",
      summaries: [],
    },
  };
}

function appendEventForParticipant(
  eventsByPandaId: Map<string, V2Event[]>,
  participantId: string,
  event: V2Event,
  pandaIds?: ReadonlySet<string>,
): void {
  if (pandaIds && !pandaIds.has(participantId)) return;
  const list = eventsByPandaId.get(participantId);
  if (list) list.push(event);
  else eventsByPandaId.set(participantId, [event]);
}

export function buildCorePandas(core: V2CoreDataset, pandaIds?: ReadonlySet<string>): PandaDetail[] {
  if (pandaIds && pandaIds.size === 0) return [];

  const placesById = new Map<string, V2Place>();
  for (const place of core.places) placesById.set(place.placeId, place);

  const residenciesByPandaId = new Map<string, V2Residency[]>();
  for (const residency of core.residencies) {
    if (pandaIds && !pandaIds.has(residency.pandaId)) continue;
    const list = residenciesByPandaId.get(residency.pandaId);
    if (list) list.push(residency);
    else residenciesByPandaId.set(residency.pandaId, [residency]);
  }

  const eventsByPandaId = new Map<string, V2Event[]>();
  for (const event of core.events) {
    if (!event.occurredOn) continue;
    const participants = event.participantIds;
    if (participants.length === 0) continue;
    if (participants.length === 1) {
      appendEventForParticipant(eventsByPandaId, participants[0]!, event, pandaIds);
    } else if (participants.length === 2) {
      appendEventForParticipant(eventsByPandaId, participants[0]!, event, pandaIds);
      if (participants[1] !== participants[0]) {
        appendEventForParticipant(eventsByPandaId, participants[1]!, event, pandaIds);
      }
    } else {
      for (const participantId of new Set(participants)) {
        appendEventForParticipant(eventsByPandaId, participantId, event, pandaIds);
      }
    }
  }

  const { fatherByChildId, motherByChildId } = indexLineageParents(core.lineage);
  const pandas = pandaIds ? core.pandas.filter((panda) => pandaIds.has(panda.pandaId)) : core.pandas;

  return pandas.map((panda) => buildPanda(
    panda,
    placesById,
    residenciesByPandaId.get(panda.pandaId) ?? EMPTY_RESIDENCIES,
    eventsByPandaId.get(panda.pandaId) ?? EMPTY_EVENTS,
    fatherByChildId.get(panda.pandaId) ?? null,
    motherByChildId.get(panda.pandaId) ?? null,
    core.release,
  ));
}

export function pandaIdsForPlace(core: Pick<V2CoreDataset, "residencies" | "events">, placeId: string): Set<string> {
  const pandaIds = new Set<string>();
  for (const residency of core.residencies) {
    if ((residency.startOn || !residency.endOn) && residency.placeId === placeId) {
      pandaIds.add(residency.pandaId);
    }
  }
  for (const event of core.events) {
    if (event.occurredOn && (event.fromPlaceId === placeId || event.toPlaceId === placeId)) {
      for (const participantId of event.participantIds) pandaIds.add(participantId);
    }
  }
  return pandaIds;
}

export function pandaIdsForInstitutionPlaces(
  core: Pick<V2CoreDataset, "residencies">,
  placeIds: ReadonlySet<string>,
): Set<string> {
  const pandaIds = new Set<string>();
  if (placeIds.size === 0) return pandaIds;
  for (const residency of core.residencies) {
    if (residency.startOn && residency.placeId !== null && placeIds.has(residency.placeId)) {
      pandaIds.add(residency.pandaId);
    }
  }
  return pandaIds;
}
