import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";

import { primaryName } from "@zhipanda/my-panda";

import {
  buildCorePandas,
  indexLineageParents,
  pandaIdsForInstitutionPlaces,
  pandaIdsForPlace,
} from "../../features/public-content/public-v2-hydration.ts";

/**
 * Reference baseline implementation of buildCorePandas (pre-optimization)
 * used to verify exact field-for-field PandaDetail equivalence.
 */
function baselineBuildCorePandas(core, pandaIds) {
  const factFor = (panda, ...fieldKeys) => {
    const wanted = new Set(fieldKeys);
    return panda.facts.find((fact) => wanted.has(fact.fieldKey));
  };
  const textFact = (panda, ...fieldKeys) => {
    const value = factFor(panda, ...fieldKeys)?.value;
    return typeof value === "string" && value.trim() ? value : null;
  };
  const primaryName = (panda, locale) => {
    const languageMatches = locale === "zh"
      ? new Set(["zh", "zh-CN", "zh-Hans", "zh-Hant"])
      : new Set(["en", "en-US", "en-GB"]);
    return panda.names.find((name) => name.isPrimary && languageMatches.has(name.languageTag))?.value
      ?? panda.names.find((name) => languageMatches.has(name.languageTag))?.value
      ?? null;
  };
  const pandaSex = (panda) => {
    const value = textFact(panda, "identity.sex", "sex")?.toLocaleLowerCase();
    if (value === "male" || value === "female") return value;
    return "unknown";
  };
  const pandaStatus = (panda) => {
    const value = textFact(panda, "life_status", "identity.life_status", "status")?.toLocaleLowerCase();
    if (value === "alive" || value === "deceased" || value === "unknown") return value;
    return textFact(panda, "identity.death_date", "death_date") ? "deceased" : "unknown";
  };
  const normalizeResidencyStatus = (status) => {
    if (status === "provisional") return "provisional";
    if (status === "confirmed_country_level") return "confirmed_country_level";
    return "confirmed";
  };
  const normalizeDatePrecision = (value) => (value === "month" || value === "year" ? value : "day");
  const normalizeEventType = (value) => {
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
    return allowed.has(value) ? value : "observation";
  };
  const normalizeEventStatus = (value) => {
    if (value === "completed" || value === "cancelled" || value === "disputed") return value;
    return "announced";
  };

  const placesById = new Map(core.places.map((place) => [place.placeId, place]));
  const pandas = pandaIds ? core.pandas.filter((panda) => pandaIds.has(panda.pandaId)) : core.pandas;

  return pandas.map((panda) => {
    const pandaResidencies = core.residencies.filter((item) => item.pandaId === panda.pandaId && item.startOn);
    const currentResidency = pandaResidencies.find((item) => !item.endOn) ?? null;
    const currentPlace = currentResidency ? placesById.get(currentResidency.placeId) ?? null : null;
    const pandaEvents = core.events.filter((event) => event.participantIds.includes(panda.pandaId) && event.occurredOn);
    const fatherId = core.lineage.find((item) => item.childId === panda.pandaId && item.parentRole === "father")?.parentId ?? null;
    const motherId = core.lineage.find((item) => item.childId === panda.pandaId && item.parentRole === "mother")?.parentId ?? null;
    const names = panda.names.map((name) => ({
      value: name.value,
      language: name.languageTag,
      kind: name.nameKind,
      primary: name.isPrimary,
      source_ids: [],
    }));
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
      cover_image_url: null,
      search_terms: [panda.canonicalSlug, ...panda.legacySlugs, ...panda.names.map((name) => name.value)],
      intro: null,
      birthplace: null,
      tags: [],
      father_id: fatherId,
      mother_id: motherId,
      habitats: [],
      media: [],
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
      sources: [],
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
          residency_type: residency.residencyType,
          start_date: residency.startOn,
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
        event_date: event.occurredOn,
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
        license_state: "no_licensed_media",
        display_mode: "designed_empty_state",
        source_ids: [],
      },
      public_revision: {
        data_version: core.release.version,
        public_schema_version: "v2",
        summaries: [],
      },
    };
  });
}

function createRichFixture() {
  return {
    release: { version: "2026.12.19" },
    places: [
      { placeId: "place-cd", slug: "chengdu-base", region: "Sichuan", countryCode: "CN", placeType: "facility" },
      { placeId: "place-ueno", slug: "ueno-zoo", region: null, countryCode: "JP", placeType: "facility" },
      { placeId: "place-bfx", slug: "bifengxia", region: "Sichuan", countryCode: "CN", placeType: "facility" },
    ],
    pandas: [
      {
        pandaId: "panda-1",
        canonicalSlug: "he-hua",
        legacySlugs: ["hua-hua"],
        names: [
          { value: "花花", languageTag: "zh-CN", nameKind: "nickname", isPrimary: false },
          { value: "和花", languageTag: "zh-Hans", nameKind: "official", isPrimary: true },
          { value: "He Hua", languageTag: "en-US", nameKind: "official", isPrimary: true },
        ],
        facts: [
          { fieldKey: "identity.sex", value: "Female", status: "confirmed", lastVerifiedOn: "2026-01-01" },
          { fieldKey: "identity.life_status", value: "Alive", status: "confirmed", lastVerifiedOn: "2026-01-01" },
          { fieldKey: "identity.birth_date", value: "2020-07-04", status: "confirmed", lastVerifiedOn: "2026-01-01" },
        ],
      },
      {
        pandaId: "panda-2",
        canonicalSlug: "xiang-xiang",
        legacySlugs: [],
        names: [
          { value: "Xiang Xiang", languageTag: "en", nameKind: "official", isPrimary: false },
        ],
        facts: [
          { fieldKey: "sex", value: "male", status: "provisional", lastVerifiedOn: "2026-02-01" },
          { fieldKey: "death_date", value: "2025-11-01", status: "disputed", lastVerifiedOn: "2026-02-01" },
          { fieldKey: "birth_date", value: "   ", status: "confirmed", lastVerifiedOn: "2026-02-01" },
        ],
      },
      {
        pandaId: "panda-3",
        canonicalSlug: "unnamed-cub",
        legacySlugs: ["cub-legacy"],
        names: [
          { value: "Bébé", languageTag: "fr", nameKind: "official", isPrimary: true },
        ],
        facts: [],
      },
    ],
    residencies: [
      // Missing startOn should be ignored
      { residencyId: "r-skip", pandaId: "panda-1", placeId: "place-ueno", status: "confirmed", residencyType: "loan", startOn: null, endOn: null, sourceIds: [] },
      // Multiple residencies preserving order
      { residencyId: "r-1", pandaId: "panda-1", placeId: "place-ueno", status: "provisional", residencyType: "loan", startOn: "2021-01-01", startPrecision: "month", endOn: "2023-02-21", endPrecision: "day", sourceIds: ["s1"] },
      { residencyId: "r-2", pandaId: "panda-1", placeId: "place-cd", status: "confirmed", residencyType: "birth", startOn: "2023-02-22", startPrecision: "day", endOn: null, sourceIds: ["s2"] },
      { residencyId: "r-3", pandaId: "panda-2", placeId: "place-bfx", status: "confirmed_country_level", residencyType: "transfer", startOn: "2022-05-01", startPrecision: "year", endOn: null, sourceIds: [] },
    ],
    events: [
      // Missing occurredOn should be ignored
      { eventId: "e-skip", eventType: "arrival", eventStatus: "completed", occurredOn: null, participantIds: ["panda-3"], fromPlaceId: "place-ueno", toPlaceId: "place-cd", sourceIds: [] },
      // Duplicate participantIds (length 2) -> panda-1 must appear once
      { eventId: "e-dup-2", eventType: "birth", eventStatus: "completed", occurredOn: "2020-07-04", occurredPrecision: "day", participantIds: ["panda-1", "panda-1"], fromPlaceId: null, toPlaceId: "place-cd", sourceIds: ["s1"] },
      // Duplicate participantIds (length > 2) -> panda-1 and panda-2 must each appear once
      { eventId: "e-dup-many", eventType: "transfer", eventStatus: "completed", occurredOn: "2023-02-21", occurredPrecision: "month", participantIds: ["panda-1", "panda-2", "panda-1", "panda-2"], fromPlaceId: "place-ueno", toPlaceId: "place-bfx", sourceIds: ["s2"] },
      // Unknown eventType normalized to observation, single participant
      { eventId: "e-unknown", eventType: "custom_milestone", eventStatus: "unknown_status", occurredOn: "2024-06-01", occurredPrecision: "year", participantIds: ["panda-2"], fromPlaceId: null, toPlaceId: null, sourceIds: [] },
    ],
    lineage: [
      // Multiple lineage assertions per child -> first matching assertion per role wins
      { assertionId: "l-1", childId: "panda-1", parentId: "dad-first", parentRole: "father", sourceIds: ["s1"] },
      { assertionId: "l-2", childId: "panda-1", parentId: "dad-second", parentRole: "father", sourceIds: ["s2"] },
      { assertionId: "l-3", childId: "panda-1", parentId: "mom-first", parentRole: "mother", sourceIds: ["s1"] },
      { assertionId: "l-4", childId: "panda-1", parentId: "mom-second", parentRole: "mother", sourceIds: ["s2"] },
      { assertionId: "l-5", childId: "panda-2", parentId: "mom-2", parentRole: "mother", sourceIds: [] },
    ],
  };
}

function createSyntheticDataset(pandaCount) {
  const placeCount = 40;
  const places = Array.from({ length: placeCount }, (_, index) => ({
    placeId: `place-${index}`,
    slug: `place-slug-${index}`,
    region: index % 3 === 0 ? null : `Region-${index % 10}`,
    countryCode: index % 2 === 0 ? "CN" : "JP",
    placeType: "facility",
  }));

  const pandas = Array.from({ length: pandaCount }, (_, index) => ({
    pandaId: `panda-${index}`,
    canonicalSlug: `panda-slug-${index}`,
    legacySlugs: index % 4 === 0 ? [`legacy-${index}`] : [],
    names: [
      { value: `熊猫${index}`, languageTag: "zh-Hans", nameKind: "official", isPrimary: true },
      { value: `Panda ${index}`, languageTag: "en", nameKind: "official", isPrimary: true },
    ],
    facts: [
      { fieldKey: "identity.sex", value: index % 2 === 0 ? "female" : "male", status: "confirmed", lastVerifiedOn: "2026-01-01" },
      { fieldKey: "identity.life_status", value: "alive", status: "confirmed", lastVerifiedOn: "2026-01-01" },
      { fieldKey: "identity.birth_date", value: "2020-07-04", status: "confirmed", lastVerifiedOn: "2026-01-01" },
    ],
  }));

  const residencies = [];
  const events = [];
  const lineage = [];

  for (let i = 0; i < pandaCount; i += 1) {
    const pandaId = `panda-${i}`;
    residencies.push(
      {
        residencyId: `r-${i}-0`,
        pandaId,
        placeId: `place-${i % placeCount}`,
        status: "confirmed",
        residencyType: "birth",
        startOn: "2020-07-04",
        startPrecision: "day",
        endOn: "2022-01-01",
        endPrecision: "day",
        sourceIds: ["s1"],
      },
      {
        residencyId: `r-${i}-1`,
        pandaId,
        placeId: `place-${(i + 1) % placeCount}`,
        status: "confirmed",
        residencyType: "transfer",
        startOn: "2022-01-02",
        startPrecision: "day",
        endOn: null,
        sourceIds: ["s2"],
      },
    );
    events.push(
      {
        eventId: `e-${i}-0`,
        eventType: "birth",
        eventStatus: "completed",
        occurredOn: "2020-07-04",
        occurredPrecision: "day",
        participantIds: [pandaId],
        fromPlaceId: null,
        toPlaceId: `place-${i % placeCount}`,
        sourceIds: ["s1"],
      },
      {
        eventId: `e-${i}-1`,
        eventType: "transfer",
        eventStatus: "completed",
        occurredOn: "2022-01-02",
        occurredPrecision: "day",
        participantIds: [pandaId, `panda-${(i + 1) % pandaCount}`],
        fromPlaceId: `place-${i % placeCount}`,
        toPlaceId: `place-${(i + 1) % placeCount}`,
        sourceIds: ["s2"],
      },
    );
    if (i >= 2) {
      lineage.push(
        { assertionId: `l-f-${i}`, childId: pandaId, parentId: `panda-${i - 2}`, parentRole: "father", sourceIds: [] },
        { assertionId: `l-m-${i}`, childId: pandaId, parentId: `panda-${i - 1}`, parentRole: "mother", sourceIds: [] },
      );
    }
  }

  return { release: { version: "2026.12.19" }, places, pandas, residencies, events, lineage };
}

function minPairMs(smallFn, largeFn, warmups = 4, runs = 11) {
  for (let i = 0; i < warmups; i += 1) {
    smallFn();
    largeFn();
  }
  let smallMin = Number.POSITIVE_INFINITY;
  let largeMin = Number.POSITIVE_INFINITY;
  for (let i = 0; i < runs; i += 1) {
    const measure = (fn) => {
      const start = performance.now();
      fn();
      return performance.now() - start;
    };
    if (i % 2 === 0) {
      smallMin = Math.min(smallMin, measure(smallFn));
      largeMin = Math.min(largeMin, measure(largeFn));
    } else {
      largeMin = Math.min(largeMin, measure(largeFn));
      smallMin = Math.min(smallMin, measure(smallFn));
    }
  }
  return { smallMs: smallMin, largeMs: largeMin };
}

test("buildCorePandas matches baseline PandaDetail output field-for-field", () => {
  const core = createRichFixture();
  const actual = buildCorePandas(core);
  const expected = baselineBuildCorePandas(core);

  assert.deepEqual(actual, expected);
  assert.equal(actual[0].events.length, 2, "duplicate participantIds in one event must not duplicate panda.events");
  assert.equal(actual[0].father_id, "dad-first");
  assert.equal(actual[0].mother_id, "mom-first");
  assert.equal(actual[0].residencies.length, 2, "residency missing startOn must be filtered out");
  assert.equal(actual[2].name_zh, "unnamed-cub");
  assert.equal(actual[2].name_en, null);

  // Narrowed pandaIds subset and empty set
  const subset = new Set(["panda-2", "missing-panda"]);
  assert.deepEqual(buildCorePandas(core, subset), baselineBuildCorePandas(core, subset));
  assert.deepEqual(buildCorePandas(core, new Set()), []);
});

test("indexLineageParents keeps the first matching assertion per child and role", () => {
  const { fatherByChildId, motherByChildId } = indexLineageParents(createRichFixture().lineage);
  assert.equal(fatherByChildId.get("panda-1"), "dad-first");
  assert.equal(motherByChildId.get("panda-1"), "mom-first");
  assert.equal(fatherByChildId.get("panda-2"), undefined);
  assert.equal(motherByChildId.get("panda-2"), "mom-2");
});

test("place and institution pandaIds pre-filtering matches full-catalog filtering exactly", () => {
  const core = createRichFixture();
  const allPandas = buildCorePandas(core);

  for (const placeId of ["place-cd", "place-ueno", "place-bfx", "place-none"]) {
    const prefiltered = buildCorePandas(core, pandaIdsForPlace(core, placeId));
    const fullFiltered = allPandas.filter((panda) =>
      panda.residencies.some((residency) => residency.facility_id === placeId)
        || panda.events.some((event) => event.from_facility_id === placeId || event.to_facility_id === placeId),
    );
    assert.deepEqual(prefiltered, fullFiltered);
  }

  for (const placeIds of [new Set(["place-cd", "place-bfx"]), new Set(["place-ueno"]), new Set()]) {
    const prefiltered = buildCorePandas(core, pandaIdsForInstitutionPlaces(core, placeIds));
    const fullFiltered = allPandas.filter((panda) =>
      panda.residencies.some((residency) => residency.facility_id !== null && placeIds.has(residency.facility_id)),
    );
    assert.deepEqual(prefiltered, fullFiltered);
  }
});

test("buildCorePandas scales linearly rather than quadratically as catalog size grows", () => {
  const small = createSyntheticDataset(500);
  const large = createSyntheticDataset(4000);

  const { smallMs, largeMs } = minPairMs(
    () => buildCorePandas(small),
    () => buildCorePandas(large),
  );
  const ratio = largeMs / Math.max(smallMs, 0.1);

  // 8x input size: linear scaling is ~8x, whereas O(N^2) quadratic scaling is ~64x.
  assert.ok(
    ratio < 24,
    `Expected near-linear scaling for 8x input (500 -> 4000 pandas), got ${ratio.toFixed(2)}x (${smallMs.toFixed(2)} ms -> ${largeMs.toFixed(2)} ms)`,
  );
});

test("a parent known only through its child is named after the child", () => {
  const named = (value) => ({ names: [{ value, nameKind: "official", languageTag: "zh-Hans", isPrimary: true }] });
  assert.equal(primaryName(named("爱乐父系依赖节点"), "zh"), "爱乐的爸爸");
  assert.equal(primaryName(named("秦岭秦秦母系依赖节点"), "zh"), "秦岭秦秦的妈妈");
});
