import type { JsonValue } from "../../panda/application/panda.application.js";
import type { FacilityVisitGuide, InstitutionProfile } from "../../places/application/visitor-content.js";

export interface PublicReadRelease {
  releaseId: string;
  version: string;
}

// The facts a panda carries in the public list and in profile relatives. The panda detail
// carries every published fact.
export const LISTING_FACT_KEYS = ["sex", "life_status", "birth_date", "death_date"] as const;

export interface PublicFactSummary {
  fieldKey: string;
  value?: JsonValue;
  status: string;
  lastVerifiedOn: string;
  conclusionVersion: number;
}

export interface PublicPandaCurrentPlaceSummary {
  placeId: string;
  slug: string;
  placeType: string;
  nameZh?: string;
  nameEn?: string;
  countryCode?: string;
  region?: string;
}

export interface PublicPandaSummary {
  pandaId: string;
  canonicalSlug: string;
  legacySlugs: string[];
  names: Array<{
    languageTag: string;
    nameKind: string;
    value: string;
    isPrimary: boolean;
  }>;
  facts: PublicFactSummary[];
  currentPlace?: PublicPandaCurrentPlaceSummary;
  hasFullBleedCover?: boolean;
}

export interface PublicPandaFactBundle {
  pandaId: string;
  facts: PublicFactSummary[];
  evidenceSourceIds: string[];
}

export interface PublicDeliverableCorpusSources {
  release: PublicReadRelease;
  pandas: PublicPandaFactBundle[];
  evidence: PublicEvidenceSummary[];
}

export interface PublicPlaceSummary {
  placeId: string;
  institutionId?: string;
  slug: string;
  placeType: string;
  nameZh?: string;
  nameEn?: string;
  countryCode?: string;
  region?: string;
  longitude?: number;
  latitude?: number;
  visitGuide?: FacilityVisitGuide;
  /** Slugs of duplicate places merged into this one; requests for them get this place. */
  legacySlugs?: string[];
}

export interface PublicInstitutionSummary {
  institutionId: string;
  slug: string;
  nameZh?: string;
  nameEn?: string;
  countryCode?: string;
  profile?: InstitutionProfile;
}

export interface PublicFormerResidentSummary {
  panda: PublicPandaSummary;
  fromYear?: number;
  toYear?: number;
  bornHere: boolean;
}

export interface PublicInstitutionStaySummary {
  pandaId: string;
  placeId: string;
  startOn?: string;
  endOn?: string;
}

export interface PublicInstitutionDetail {
  release: PublicReadRelease;
  institution: PublicInstitutionSummary;
  /** The institution's deliverable facilities, each with its own visit guide. */
  places: PublicPlaceSummary[];
  residents: PublicPandaSummary[];
  former: PublicFormerResidentSummary[];
  stays: PublicInstitutionStaySummary[];
  bornHereCount: number;
}

export interface PublicEvidenceSummary {
  sourceId: string;
  publisher: string;
  title: string;
  url: string;
  publishedOn?: string;
  lastVerifiedOn: string;
  languageTag: string;
  accessState: string;
  evidenceTier?: string;
  publicSummary?: string;
}

export interface PublicMediaSummary {
  assetId: string;
  pandaId: string;
  sourceId?: string;
  usageRole: string;
  displayOrder: number;
  objectKey: string;
  contentSha256: string;
  mediaType: string;
  title?: string;
  creator?: string;
  copyrightText?: string;
  license?: string;
  attributionText?: string;
  takenAt?: string;
  fullBleedReady?: boolean;
}

export interface PublicLineageSummary {
  assertionId: string;
  childId: string;
  parentId: string;
  parentRole: string;
  status: string;
  sourceIds: string[];
}

export interface PublicResidencySummary {
  residencyId: string;
  pandaId: string;
  placeId: string;
  residencyType: string;
  startOn?: string;
  startPrecision: string;
  endOn?: string;
  endPrecision?: string;
  status: string;
  sourceIds: string[];
}

export interface PublicLifeEventSummary {
  eventId: string;
  eventType: string;
  eventStatus: string;
  occurredOn?: string;
  occurredPrecision: string;
  fromPlaceId?: string;
  toPlaceId?: string;
  summary?: string;
  participantIds: string[];
  sourceIds: string[];
}

export interface PublicStats {
  pandaCount: number;
  institutionCount: number;
  placeCount: number;
  lineageCount: number;
  residencyCount: number;
  lifeEventCount: number;
  mediaCount: number;
  evidenceSourceCount: number;
}

export interface PublicPandaDetail {
  release: PublicReadRelease;
  panda: PublicPandaSummary;
  /** Parents, children, siblings and grandparents of `panda`, with listing facts only. */
  relatives: PublicPandaSummary[];
  lineage: PublicLineageSummary[];
  residencies: PublicResidencySummary[];
  events: PublicLifeEventSummary[];
  media: PublicMediaSummary[];
  evidence: PublicEvidenceSummary[];
}

export interface PublicCorpusVersion {
  release: PublicReadRelease;
  controlsSha256: string;
}

export interface PublicPandaSummaryDetail {
  release: PublicReadRelease;
  panda: PublicPandaSummary;
  /** The panda's first deliverable image in display order, if any. */
  cover?: PublicMediaSummary;
}

export type PublicReadResult<T> =
  | { kind: "unavailable" }
  | { kind: "not_found" }
  | { kind: "ok"; value: T };

export interface PublicReadPort {
  currentRelease(): Promise<PublicReadResult<PublicReadRelease>>;
  corpusVersion(): Promise<PublicReadResult<PublicCorpusVersion>>;
  listPandas(): Promise<PublicReadResult<{ release: PublicReadRelease; items: PublicPandaSummary[] }>>;
  getPanda(slug: string): Promise<PublicReadResult<PublicPandaDetail>>;
  /** One panda's full facts and first deliverable cover image, looked up by pandaId. */
  getPandaSummary(pandaId: string): Promise<PublicReadResult<PublicPandaSummaryDetail>>;
  /** The first deliverable image of each requested panda, in display order. */
  listPandaCovers(pandaIds: readonly string[]): Promise<PublicReadResult<{ release: PublicReadRelease; items: PublicMediaSummary[] }>>;
  listPlaces(): Promise<PublicReadResult<{ release: PublicReadRelease; items: PublicPlaceSummary[] }>>;
  getPlace(slug: string): Promise<PublicReadResult<{ release: PublicReadRelease; place: PublicPlaceSummary }>>;
  listInstitutions(): Promise<PublicReadResult<{ release: PublicReadRelease; items: PublicInstitutionSummary[] }>>;
  getInstitution(slug: string): Promise<PublicReadResult<PublicInstitutionDetail>>;
  listLineage(): Promise<PublicReadResult<{ release: PublicReadRelease; items: PublicLineageSummary[] }>>;
  listResidencies(): Promise<PublicReadResult<{ release: PublicReadRelease; items: PublicResidencySummary[] }>>;
  listLifeEvents(): Promise<PublicReadResult<{ release: PublicReadRelease; items: PublicLifeEventSummary[] }>>;
  getEvidence(sourceId: string): Promise<PublicReadResult<{ release: PublicReadRelease; source: PublicEvidenceSummary }>>;
  stats(): Promise<PublicReadResult<{ release: PublicReadRelease; stats: PublicStats }>>;
  getDeliverableCorpusSources(): Promise<PublicReadResult<PublicDeliverableCorpusSources>>;
}

export const PUBLIC_READ_PORT = Symbol("PUBLIC_READ_PORT");
