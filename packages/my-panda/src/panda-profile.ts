import type { components } from "@zhipanda/api-client";

import { fullDate, placeTimeZone } from "./panda-day.ts";
import {
  BIRTH_DATE_FIELD_KEYS,
  type Doubt,
  type Locale,
  type PandaSex,
  type PandaStatus,
  currentStay,
  pandaSex,
  pandaStatus,
  primaryName,
  textFact,
  textInLocale,
  type V2Lineage,
  type V2Media,
  type V2Panda,
  type V2Place,
} from "./panda-record.ts";
import { type RecordedHome, recordedHome } from "./recorded-home.ts";

export type V2PandaDetail = components["schemas"]["PublicPandaDetailDto"];

export type Relation =
  | "father" | "mother" | "twin"
  | "elder-brother" | "elder-sister" | "younger-brother" | "younger-sister" | "brother" | "sister" | "sibling"
  | "son" | "daughter" | "child"
  | "fathers-father" | "fathers-mother" | "mothers-father" | "mothers-mother";

export interface Relative {
  id: string;
  slug: string;
  name: string;
  relation: Relation;
  photo: string | null;
  doubt: Doubt;
}

export interface ProfilePhoto {
  id: string;
  src: string;
  credit: string | null;
  sourceUrl: string | null;
}

export interface ProfilePlace {
  slug: string | null;
  name: string;
}

export type DatePrecision = "day" | "month" | "year";

export interface LifeMoment {
  id: string;
  kind: "birth" | "moved" | "left" | "naming" | "debut" | "death" | "lives" | "recorded";
  /** Null only for a home whose first day is not known. */
  date: string | null;
  precision: DatePrecision;
  place: ProfilePlace | null;
  /** The panda still lives where this moment took it. */
  current: boolean;
  doubt: Doubt;
}

export interface BirthDetails {
  time: string | null;
  weightGrams: number | null;
  lengthCm: number | null;
  approximate: boolean;
  doubt: Doubt;
}

export interface PandaProfile {
  id: string;
  slug: string;
  name: string;
  nameZh: string;
  nameEn: string;
  /** The name in the other language, then its pinyin. */
  alsoWritten: string[];
  nicknames: string[];
  nameMeaning: { text: string; doubt: Doubt } | null;
  sex: PandaSex;
  sexDoubt: Doubt;
  status: PandaStatus;
  statusDoubt: Doubt;
  birthDate: string | null;
  birthDoubt: Doubt;
  deathDate: string | null;
  home: (ProfilePlace & { countryOnly: boolean; timeZone: string | null; doubt: Doubt }) | null;
  /** Where it was last written down to live, when no home with a stay is published. */
  lastRecord: RecordedHome | null;
  birth: BirthDetails | null;
  life: LifeMoment[];
  relatives: Relative[];
  /** The family tree page only knows relations with a published parentage record. */
  inFamilyTree: boolean;
  photos: ProfilePhoto[];
  sources: Array<{ id: string; publisher: string; title: string; url: string }>;
  checkedOn: string | null;
}

/** A parent or twin that only the panda's own record names. */
export interface NamedRelative {
  reference: string;
  relation: "father" | "mother" | "twin";
  doubt: Doubt;
}

type Fact = V2Panda["facts"][number];

const HAN = /[\u3400-\u9fff]/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function doubtOf(status: string): Doubt {
  return status === "provisional" || status === "disputed" ? status : null;
}

function usable(panda: V2Panda, keys: readonly string[]): Fact[] {
  return keys.flatMap((key) => panda.facts.filter((fact) => fact.fieldKey === key && fact.value !== null && fact.value !== undefined));
}

function slugIn(value: unknown, keys: readonly string[]): string | null {
  const found = isRecord(value) ? keys.map((key) => value[key]).find((item) => typeof item === "string") : value;
  return typeof found === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(found) ? found : null;
}

/** The day in a death fact: "2016-12-28", "2020-08-27T10:00:00+08:00" or { date: "2016-12-28", … }. */
function deathDay(fact: Fact): Fact[] {
  const written = isRecord(fact.value) ? fact.value.date : fact.value;
  const day = typeof written === "string" ? fullDate(written.slice(0, 10)) : null;
  return day ? [{ ...fact, value: day }] : [];
}

/**
 * Some basics are only in the panda's own record, under "local.", and not yet in the published field.
 * One counts as the field itself, with its mark while it is not settled.
 * A settled one also settles a published field that says the same.
 */
export function withOwnRecord(panda: V2Panda): V2Panda {
  const own = ["life_status", "sex", "birth_date", "birth_date_precision", "death_date"].flatMap((fieldKey) => {
    const facts = fieldKey === "death_date"
      ? usable(panda, ["local.death_date", "local.death_datetime"]).flatMap(deathDay)
      : usable(panda, [`local.${fieldKey}`]);
    const fact = facts.find((item) => item.status === "confirmed") ?? facts[0];
    return fact ? [{ ...fact, fieldKey }] : [];
  });
  const published = panda.facts.map((fact) =>
    own.find((item) => item.status === "confirmed" && item.fieldKey === fact.fieldKey && item.value === fact.value) ?? fact);
  const missing = own.filter((item) => !panda.facts.some((fact) => fact.fieldKey === item.fieldKey));
  return { ...panda, facts: [...published, ...missing] };
}

/** The doubt left about whether a panda is alive. A settled last day leaves none. */
export function lifeStatusDoubt(panda: V2Panda): Doubt {
  const status = pandaStatus(panda);
  if (status === "unknown") return null;
  if (status === "deceased" && usable(panda, ["death_date"]).some((fact) => fact.status === "confirmed")) return null;
  return doubtOf(usable(panda, ["life_status"])[0]?.status ?? "confirmed");
}

/** The doubt left about the day a panda was born. */
export function birthDateDoubt(panda: V2Panda): Doubt {
  return doubtOf(panda.facts.find((fact) => BIRTH_DATE_FIELD_KEYS.has(fact.fieldKey))?.status ?? "confirmed");
}

/** The record names some parents and twins that have no published parentage record yet. */
export function namedRelatives(panda: V2Panda): NamedRelative[] {
  // This one says that the parentage is disputed, without saying which parent.
  const disputed = panda.facts.some((fact) => fact.fieldKey === "local.parentage_assertion_status_override" && fact.status === "disputed");
  const read = (relation: NamedRelative["relation"], keys: readonly string[], valueKeys: readonly string[]) =>
    usable(panda, keys).flatMap((fact) => {
      const reference = slugIn(fact.value, valueKeys);
      return reference ? [{ relation, reference, doubt: disputed && relation !== "twin" ? "disputed" as const : doubtOf(fact.status) }] : [];
    }).slice(0, 1);
  return [
    ...read("father", ["local.father_subject_resolution", "local.father", "local.parents"], ["subject_id", "father_id", "father"]),
    ...read("mother", ["local.mother_subject_resolution", "local.mother", "local.parents"], ["subject_id", "mother_id", "mother"]),
    ...read("twin", ["local.twin_subject_resolution", "local.twin", "local.twin_sibling"], ["subject_id", "twin_id"]),
  ];
}

export function nameOf(panda: V2Panda, locale: Locale): string {
  const other = locale === "zh" ? "en" : "zh";
  return primaryName(panda, locale) ?? primaryName(panda, other) ?? panda.canonicalSlug;
}

function nicknames(panda: V2Panda, locale: Locale, known: readonly string[]): string[] {
  const aliases = panda.names
    .filter((name) => (name.nameKind === "nickname" || (!name.isPrimary && name.nameKind === "alias")) && name.languageTag.startsWith(locale))
    .sort((left, right) => Number(right.nameKind === "nickname") - Number(left.nameKind === "nickname"))
    .flatMap((name) => textInLocale(name.value, locale) ?? []);
  const facts = usable(panda, ["local.documented_nicknames", "local.documented_nickname", "local.public_nickname", "local.affectionate_nickname"])
    .flatMap((fact) => (Array.isArray(fact.value) ? fact.value as unknown[] : [fact.value]))
    .flatMap((value) => (typeof value === "string" ? textInLocale(value, locale) ?? [] : []));
  return [...new Set([...aliases, ...facts])]
    // Some aliases are page addresses, or the cut-off end of a longer note.
    .filter((name) => !known.includes(name) && !/^[a-z0-9]+(?:-[a-z0-9]+)+$/u.test(name) && !/^[^(]*\)/u.test(name))
    .slice(0, 4);
}

function nameMeaning(panda: V2Panda, locale: Locale): PandaProfile["nameMeaning"] {
  for (const fact of usable(panda, ["local.name_meaning"])) {
    const value: unknown = isRecord(fact.value) ? fact.value[`meaning_${locale}`] : fact.value;
    const text = typeof value === "string" ? textInLocale(value, locale) : null;
    if (text) return { text, doubt: doubtOf(fact.status) };
  }
  return null;
}

function numberIn(value: unknown, keys: readonly string[]): number | null {
  if (typeof value === "number") return value;
  if (!isRecord(value)) return null;
  return keys.map((key) => value[key]).find((item) => typeof item === "number") as number | undefined ?? null;
}

function birthDetails(panda: V2Panda): BirthDetails | null {
  const moment = usable(panda, ["local.birth_datetime", "local.birth_time"])[0];
  const written = isRecord(moment?.value) ? moment.value.time : moment?.value;
  const time = typeof written === "string" ? /(?:^|T)(\d{2}:\d{2})/u.exec(written)?.[1] ?? null : null;
  const size = usable(panda, ["local.birth_size", "local.birth_weight_g", "local.birth_weight_grams", "local.birth_weight"])[0];
  const weightGrams = numberIn(size?.value, ["weight_grams", "weight_g", "weight_g_approx"]);
  const lengthCm = isRecord(size?.value) ? numberIn(size.value, ["length_cm", "length_cm_approx"]) : null;
  if (!time && weightGrams === null && lengthCm === null) return null;
  const doubts = [time ? moment : null, weightGrams === null && lengthCm === null ? null : size].map((fact) => (fact ? doubtOf(fact.status) : null));
  return {
    time,
    weightGrams,
    lengthCm,
    approximate: isRecord(size?.value) && Object.keys(size.value).some((key) => key.endsWith("_approx")),
    doubt: doubts.find((doubt) => doubt === "disputed") ?? doubts.find(Boolean) ?? null,
  };
}

/** The one published place that is a whole country has neither a Chinese name nor a country code. */
const COUNTRY_ZH: Readonly<Record<string, string>> = { China: "中国" };

function placeView(place: V2Place, locale: Locale): ProfilePlace | null {
  const name = locale === "zh" ? place.nameZh ?? COUNTRY_ZH[place.nameEn ?? ""] ?? place.nameEn : place.nameEn ?? place.nameZh;
  return name ? { slug: place.placeType === "coarse_location" ? null : place.slug, name } : null;
}

/**
 * Birthplaces are written by hand: "Chengdu Research Base" has to find the place with the longer official name,
 * and so has the official name with its city behind it.
 */
function birthplace(panda: V2Panda, places: readonly V2Place[], locale: Locale): ProfilePlace | null | undefined {
  const written = usable(panda, ["birthplace", "local.birthplace", "local.birth_datetime"])
    .map((fact) => (isRecord(fact.value) ? fact.value.place : fact.value))
    .find((value) => typeof value === "string" && !/^\d{4}-/u.test(value));
  if (typeof written !== "string") return undefined;
  const match = places
    .filter((place) => place.placeType !== "coarse_location" && place.nameEn
      && (place.nameEn.includes(written) || written.startsWith(`${place.nameEn},`)))
    .sort((left, right) => left.nameEn!.length - right.nameEn!.length)[0];
  if (match) return placeView(match, locale);
  return HAN.test(written) === (locale === "zh") ? { slug: null, name: written } : null;
}

function precisionOf(value: string | undefined): DatePrecision | null {
  return value === "day" || value === "month" || value === "year" ? value : null;
}

const JOURNEY_MS = 7 * 86_400_000;
const MOVES: ReadonlySet<string> = new Set(["arrival", "transfer", "return"]);

function lifeOf(detail: V2PandaDetail, places: readonly V2Place[], locale: Locale, deathDate: string | null, lastRecord: RecordedHome | null): LifeMoment[] {
  const { panda } = detail;
  const placeById = new Map(places.map((place) => [place.placeId, place]));
  const viewOf = (placeId: string | undefined) => {
    const place = placeId ? placeById.get(placeId) : undefined;
    return place ? placeView(place, locale) : null;
  };
  const alive = pandaStatus(panda) === "alive";
  const stays = detail.residencies.filter((stay) => stay.pandaId === panda.pandaId);
  const home = currentStay(stays);
  const events = detail.events.filter((event) => event.participantIds.includes(panda.pandaId) && event.occurredOn
    // A plan or a cancelled move is not something that happened to the panda.
    && (event.eventStatus === "completed" || event.eventStatus === "disputed"));
  const birthDate = textFact(panda, BIRTH_DATE_FIELD_KEYS);
  const bornAt = birthDate;
  // A mother takes part in the birth of her cub, so only the birth on its own day is the panda's.
  const birthEvent = events.find((event) => event.eventType === "birth" && event.occurredOn === bornAt);
  const moments: LifeMoment[] = [];

  if (bornAt) {
    const firstHome = stays.find((stay) => stay.startOn === bornAt);
    const writtenBirthplace = birthplace(panda, places, locale);
    moments.push({
      id: "birth",
      kind: "birth",
      date: bornAt,
      precision: precisionOf(textFact(panda, new Set(["birth_date_precision"])) ?? undefined) ?? (bornAt.length === 4 ? "year" : bornAt.length === 7 ? "month" : "day"),
      // The written birthplace goes first, also when it has no name in this language: some birth events carry a later home.
      place: writtenBirthplace === undefined ? viewOf(birthEvent?.toPlaceId) ?? viewOf(firstHome?.placeId) : writtenBirthplace,
      current: alive && firstHome !== undefined && firstHome === home,
      doubt: birthDateDoubt(panda),
    });
  }

  for (const stay of stays) {
    const place = viewOf(stay.placeId);
    const precision = precisionOf(stay.startPrecision);
    const dated = stay.startOn !== undefined && precision !== null;
    const current = alive && stay === home;
    if (place && dated && stay.startOn !== bornAt) {
      moments.push({ id: stay.residencyId, kind: "moved", date: stay.startOn!, precision, place, current, doubt: doubtOf(stay.status) });
    } else if (place && !dated && current) {
      moments.push({ id: stay.residencyId, kind: "lives", date: null, precision: "day", place, current, doubt: doubtOf(stay.status) });
    }
    const endPrecision = precisionOf(stay.endPrecision);
    // The next home, reached a flight later, already says that it left.
    const movedOn = stay.endOn === deathDate || stays.some((other) => other !== stay && other.startOn && stay.endOn
      && Math.abs(Date.parse(other.startOn) - Date.parse(stay.endOn)) <= JOURNEY_MS);
    if (place && stay.endOn && endPrecision && !movedOn) {
      moments.push({ id: `${stay.residencyId}:end`, kind: "left", date: stay.endOn, precision: endPrecision, place, current: false, doubt: doubtOf(stay.status) });
    }
  }

  for (const event of events) {
    const date = event.occurredOn!;
    const precision = precisionOf(event.occurredPrecision);
    if (!precision) continue;
    const shared = { id: event.eventId, date, precision, current: false, doubt: doubtOf(event.eventStatus) };
    if (event.eventType === "naming") moments.push({ ...shared, kind: "naming", place: null });
    if (event.eventType === "public_debut") moments.push({ ...shared, kind: "debut", place: viewOf(event.toPlaceId) });
    const place = viewOf(event.toPlaceId);
    // A move is already told by the stay that starts or ends that day, or by the arrival at the end of the same journey.
    const told = moments.some((moment) => moment.date && ((moment.date === date && ["birth", "moved", "left"].includes(moment.kind))
      || (moment.kind === "moved" && moment.place?.name === place?.name && Math.abs(Date.parse(moment.date) - Date.parse(date)) <= JOURNEY_MS)));
    if (MOVES.has(event.eventType) && place && !told) moments.push({ ...shared, kind: "moved", place });
  }

  if (lastRecord?.seenOn) {
    const { slug, name, seenOn, doubt } = lastRecord;
    const precision = seenOn.length === 4 ? "year" : seenOn.length === 7 ? "month" : "day";
    moments.push({ id: "recorded", kind: "recorded", date: seenOn, precision, place: { slug, name }, current: false, doubt });
  }

  if (deathDate) {
    const deathFact = panda.facts.find((fact) => fact.fieldKey === "death_date");
    moments.push({ id: "death", kind: "death", date: deathDate, precision: "day", place: null, current: false, doubt: deathFact ? doubtOf(deathFact.status) : null });
  }

  moments.sort((left, right) => (left.date ?? "9999").localeCompare(right.date ?? "9999"));
  // Some stays start on the day somebody saw the panda. Where it already was is not a move.
  let at: LifeMoment | null = null;
  return moments.filter((moment) => {
    if (moment.kind === "moved" && at?.place && at.kind !== "left" && at.place.name === moment.place?.name) {
      at.current ||= moment.current;
      return false;
    }
    if (["birth", "moved", "left"].includes(moment.kind)) at = moment;
    return true;
  });
}

function siblingRelation(panda: V2Panda, sibling: V2Panda): Relation {
  const own = fullDate(textFact(panda, BIRTH_DATE_FIELD_KEYS));
  const other = fullDate(textFact(sibling, BIRTH_DATE_FIELD_KEYS));
  if (own && own === other) return "twin";
  const sex = pandaSex(sibling);
  if (sex === "unknown") return "sibling";
  const word = sex === "male" ? "brother" as const : "sister" as const;
  return own && other ? `${other < own ? "elder" : "younger"}-${word}` : word;
}

function linkDoubt(link: V2Lineage): Doubt {
  return link.status === "tentative" ? "provisional" : null;
}

function familyOf(
  detail: V2PandaDetail,
  lineage: readonly V2Lineage[],
  named: ReadonlyArray<NamedRelative & { panda: V2Panda }>,
  photos: ReadonlyMap<string, string>,
  displayName: (panda: V2Panda) => string,
): Relative[] {
  const { panda } = detail;
  const pandaById = new Map(detail.relatives.map((relative) => [relative.pandaId, relative]));
  const parentsOf = (id: string) => lineage.filter((link) => link.childId === id);
  const childrenOf = (id: string) => lineage.filter((link) => link.parentId === id).map((link) => link.childId);
  const family = new Map<string, Relative>();
  const add = (relative: V2Panda | undefined, relation: (relative: V2Panda) => Relation, doubt: Doubt = null) => {
    if (!relative || relative.pandaId === panda.pandaId || family.has(relative.pandaId)) return;
    family.set(relative.pandaId, {
      id: relative.pandaId,
      slug: relative.canonicalSlug,
      name: displayName(relative),
      relation: relation(relative),
      photo: photos.get(relative.pandaId) ?? null,
      doubt,
    });
  };

  const parents = parentsOf(panda.pandaId);
  for (const role of ["father", "mother"] as const) {
    const formal = parents.filter((link) => link.parentRole === role);
    for (const link of formal) add(pandaById.get(link.parentId), () => role, linkDoubt(link));
    if (!formal.length) for (const item of named) if (item.relation === role) add(item.panda, () => role, item.doubt);
  }
  for (const item of named) if (item.relation === "twin") add(item.panda, () => "twin", item.doubt);

  const byBirth = (left: V2Panda, right: V2Panda) =>
    (textFact(left, BIRTH_DATE_FIELD_KEYS) ?? "9999").localeCompare(textFact(right, BIRTH_DATE_FIELD_KEYS) ?? "9999");
  const known = (ids: readonly string[]) => ids.flatMap((id) => pandaById.get(id) ?? []).sort(byBirth);
  const doubtThrough = (links: readonly V2Lineage[]) => links.map(linkDoubt).find(Boolean) ?? null;
  for (const sibling of known(parents.flatMap((link) => childrenOf(link.parentId)))) {
    // One shared parent that both records confirm is enough to call them siblings.
    const shared = parents.flatMap((own) => parentsOf(sibling.pandaId)
      .filter((link) => link.parentId === own.parentId)
      .map((link) => doubtThrough([own, link])));
    add(sibling, (other) => siblingRelation(panda, other), shared.includes(null) ? null : "provisional");
  }
  for (const child of known(childrenOf(panda.pandaId))) {
    add(
      child,
      (other) => ({ male: "son", female: "daughter", unknown: "child" } as const)[pandaSex(other)],
      doubtThrough(parentsOf(child.pandaId).filter((link) => link.parentId === panda.pandaId)),
    );
  }
  for (const parent of parents) {
    for (const link of parentsOf(parent.parentId)) {
      if ((parent.parentRole === "father" || parent.parentRole === "mother") && (link.parentRole === "father" || link.parentRole === "mother")) {
        const relation = `${parent.parentRole}s-${link.parentRole}` as const;
        add(pandaById.get(link.parentId), () => relation, doubtThrough([parent, link]));
      }
    }
  }
  return [...family.values()];
}

export function buildPandaProfile({ detail: published, places, lineage, named, relativePhotos, photoUrl, locale, displayName = (panda) => nameOf(panda, locale) }: {
  detail: V2PandaDetail;
  places: readonly V2Place[];
  lineage: readonly V2Lineage[];
  /** The pandas behind namedRelatives(), without those that are not published. */
  named: ReadonlyArray<NamedRelative & { panda: V2Panda }>;
  relativePhotos: ReadonlyMap<string, string>;
  photoUrl: (media: V2Media) => string | null;
  locale: Locale;
  /** For a client that writes some names in its own way. */
  displayName?: (panda: V2Panda) => string;
}): PandaProfile {
  const detail = { ...published, panda: withOwnRecord(published.panda) };
  const { panda } = detail;
  const name = displayName(panda);
  const nameZh = nameOf(panda, "zh");
  const nameEn = nameOf(panda, "en");
  const pinyin = panda.names.find((item) => item.languageTag === "pinyin")?.value;
  const alsoWritten = [...new Set([locale === "zh" ? nameEn : nameZh, ...(pinyin ? [pinyin] : [])])].filter((item) => item !== name);
  const status = pandaStatus(panda);
  const birthPrecision = textFact(panda, new Set(["birth_date_precision"]));
  const birthDate = birthPrecision && birthPrecision !== "day" ? null : fullDate(textFact(panda, BIRTH_DATE_FIELD_KEYS));
  // Some records of living pandas carry the last day of their twin.
  const deathDate = status === "deceased" ? fullDate(textFact(panda, new Set(["death_date", "identity.death_date"]))) : null;
  const stay = status !== "deceased" ? currentStay(detail.residencies.filter((item) => item.pandaId === panda.pandaId)) : null;
  const homePlace = stay ? places.find((place) => place.placeId === stay.placeId) : undefined;
  const home = homePlace ? placeView(homePlace, locale) : null;
  const countryOnly = homePlace?.placeType === "coarse_location";
  // Some evidence is an internal note without a public address.
  const evidence = detail.evidence.filter((source) => /^https?:\/\//u.test(source.url));
  const lastRecord = status === "alive" && !home ? recordedHome(panda, places, locale) : null;
  const sourceById = new Map(evidence.map((source) => [source.sourceId, source]));
  const seenPhotos = new Set<string>();

  return {
    id: panda.pandaId,
    slug: panda.canonicalSlug,
    name,
    nameZh,
    nameEn,
    alsoWritten,
    nicknames: nicknames(panda, locale, [name, ...alsoWritten]),
    nameMeaning: nameMeaning(panda, locale),
    sex: pandaSex(panda),
    sexDoubt: doubtOf(panda.facts.find((fact) => fact.fieldKey === "sex")?.status ?? "confirmed"),
    status,
    statusDoubt: lifeStatusDoubt(panda),
    birthDate,
    birthDoubt: birthDateDoubt(panda),
    deathDate,
    home: stay && homePlace && home
      ? {
          ...home,
          countryOnly,
          timeZone: countryOnly ? null : placeTimeZone(homePlace.countryCode, homePlace.longitude),
          doubt: doubtOf(stay.status),
        }
      : null,
    lastRecord,
    birth: birthDetails(panda),
    life: lifeOf(detail, places, locale, deathDate, lastRecord),
    relatives: familyOf(detail, lineage, named, relativePhotos, displayName),
    inFamilyTree: lineage.some((link) => link.childId === panda.pandaId || link.parentId === panda.pandaId),
    photos: [...detail.media].sort((left, right) => left.displayOrder - right.displayOrder).flatMap((media) => {
      const src = photoUrl(media);
      if (!src || seenPhotos.has(media.contentSha256)) return [];
      seenPhotos.add(media.contentSha256);
      const credit = [media.attributionText ?? media.creator, media.license ?? media.copyrightText].filter(Boolean).join(locale === "zh" ? "，" : ", ");
      return [{ id: media.assetId, src, credit: credit || null, sourceUrl: media.sourceId ? sourceById.get(media.sourceId)?.url ?? null : null }];
    }),
    sources: evidence.map((source) => ({ id: source.sourceId, publisher: source.publisher, title: source.title, url: source.url })),
    checkedOn: panda.facts.map((fact) => fact.lastVerifiedOn).sort().at(-1) ?? null,
  };
}
