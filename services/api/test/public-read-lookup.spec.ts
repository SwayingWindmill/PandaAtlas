import {
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type DatabaseConnection,
  type Driver,
} from "kysely";
import { describe, expect, it } from "vitest";

import { PostgresPublicReadRepository } from "../src/modules/public-read/infrastructure/postgres-public-read.repository.js";
import { PublicReadCache } from "../src/modules/public-read/infrastructure/public-read-cache.js";
import type { Database } from "../src/platform/database/database.types.js";

const RELEASE_ID = "00000000-0000-0000-0000-000000000010";
const PANDA_ID = "00000000-0000-0000-0000-000000000001";
const RELATIVE_ID = "00000000-0000-0000-0000-000000000003";
const PLACE_ID = "00000000-0000-0000-0000-000000000002";
const HIDDEN_PLACE_ID = "00000000-0000-0000-0000-000000000004";
const SOURCE_ID = "source-1";
const HIDDEN_SOURCE_ID = "source-hidden";

interface RecordedStatement {
  sql: string;
  parameters: readonly unknown[];
}

function makePandaRow(
  canonicalSlug: string,
  legacySlugs: string[] = [],
  overrides: Partial<{
    panda_id: string;
    facts: unknown[];
    evidence_source_ids: string[];
  }> = {},
) {
  return {
    release_id: RELEASE_ID,
    panda_id: overrides.panda_id ?? PANDA_ID,
    canonical_slug: canonicalSlug,
    legacy_slugs: legacySlugs,
    names: [],
    facts: overrides.facts ?? [],
    evidence_source_ids: overrides.evidence_source_ids ?? [],
    listing_facts: [],
  };
}

function makeMediaRow(
  assetId: string,
  overrides: Partial<{
    display_order: number;
    media_type: string;
    taken_at: Date | string | null;
    source_id: string | null;
  }> = {},
) {
  return {
    asset_id: assetId,
    panda_id: PANDA_ID,
    source_id: overrides.source_id ?? null,
    usage_role: "profile",
    display_order: overrides.display_order ?? 0,
    object_key: `pandas/${assetId}.webp`,
    content_sha256: "0".repeat(64),
    media_type: overrides.media_type ?? "image/webp",
    title: null,
    creator: null,
    copyright_text: null,
    license: null,
    attribution_text: null,
    taken_at: overrides.taken_at ?? null,
  };
}

function makePlaceRow(slug: string, legacySlugs: string[] = []) {
  return {
    release_id: RELEASE_ID,
    place_id: PLACE_ID,
    institution_id: null,
    slug,
    place_type: "facility",
    name_zh: "成都",
    name_en: "Chengdu",
    country_code: "CN",
    region: null,
    longitude: null,
    latitude: null,
    visit_guide: null,
    legacy_slugs: legacySlugs,
  };
}

function recordingDb(rowsFor: (statement: string, parameters: readonly unknown[]) => unknown[]) {
  const statements: RecordedStatement[] = [];
  const connection: DatabaseConnection = {
    executeQuery: <R>(compiled: { sql: string; parameters: readonly unknown[] }) => {
      statements.push({ sql: compiled.sql, parameters: compiled.parameters });
      return Promise.resolve({ rows: rowsFor(compiled.sql, compiled.parameters) as R[] });
    },
    streamQuery: () => {
      throw new Error("streamQuery is not used");
    },
  };
  const driver: Driver = {
    init: () => Promise.resolve(),
    acquireConnection: () => Promise.resolve(connection),
    beginTransaction: () => Promise.resolve(),
    commitTransaction: () => Promise.resolve(),
    rollbackTransaction: () => Promise.resolve(),
    releaseConnection: () => Promise.resolve(),
    destroy: () => Promise.resolve(),
  };
  const db = new Kysely<Database>({
    dialect: {
      createAdapter: () => new PostgresAdapter(),
      createDriver: () => driver,
      createIntrospector: (kysely) => new PostgresIntrospector(kysely),
      createQueryCompiler: () => new PostgresQueryCompiler(),
    },
  });
  return { db, statements };
}

function baseSnapshotRows(
  statement: string,
  deliveryControlEvents: readonly {
    control_kind: string;
    resource_kind: string | null;
    resource_id: string | null;
    action: string;
  }[] = [],
): unknown[] | undefined {
  if (statement.includes('"publication"."current_release"')) {
    return [{ release_id: RELEASE_ID, version: "2026.11.22.1", lifecycle_state: "sealed" }];
  }
  if (statement.includes('"publication"."delivery_control_events"')) {
    return [...deliveryControlEvents];
  }
  return undefined;
}

describe("PostgresPublicReadRepository index-friendly slug lookups", () => {
  it("resolves canonical or legacy panda slug in one UNION ALL query and batches child reads into 2 warm queries when no relatives or evidence exist", async () => {
    const { db, statements } = recordingDb((statement) => {
      const snapshotRows = baseSnapshotRows(statement);
      if (snapshotRows !== undefined) return snapshotRows;
      if (statement.includes("from public_read.pandas") && statement.includes("1 as priority")) {
        return [makePandaRow("hua-hua", ["old-hua-hua"])];
      }
      if (statement.includes("as family_rows")) {
        return [{ family_rows: [], residency_rows: [], event_rows: [], media_rows: [] }];
      }
      return [];
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    // Warm snapshot first so we measure warm-snapshot round trips cleanly.
    await expect(repository.currentRelease()).resolves.toMatchObject({ kind: "ok" });
    statements.length = 0;

    const result = await repository.getPanda("hua-hua");
    expect(result.kind).toBe("ok");

    // Warm getPanda with no relatives and no evidence runs exactly 2 queries:
    // 1. Consolidated UNION ALL findPandaRow
    // 2. Consolidated 4-way json_agg loadPandaChildren
    expect(statements).toHaveLength(2);

    const pandaLookup = statements[0]?.sql ?? "";
    expect(pandaLookup).toContain("1 as priority");
    expect(pandaLookup).toContain("canonical_slug =");
    expect(pandaLookup).toContain("2 as priority");
    expect(pandaLookup).toContain("legacy_slugs @> array[");
    expect(pandaLookup).toContain("::text[]");
    expect(pandaLookup).toContain("order by priority, panda_id");
    expect(pandaLookup).toContain("limit 1");
    expect(pandaLookup).not.toContain("3 as priority");
    expect(pandaLookup).not.toContain("panda_id::text");

    const childrenLookup = statements[1]?.sql ?? "";
    expect(childrenLookup).toContain("as family_rows");
    expect(childrenLookup).toContain("as residency_rows");
    expect(childrenLookup).toContain("as event_rows");
    expect(childrenLookup).toContain("as media_rows");
    expect(childrenLookup).toContain("participant_ids @> array[");
    expect(childrenLookup).not.toContain("any(participant_ids)");
  });

  it("omits panda_id branch for non-UUID slugs and adds priority 3 panda_id branch for UUID slugs in a single query", async () => {
    const nonUuid = recordingDb((statement) => baseSnapshotRows(statement) ?? []);
    const nonUuidRepo = new PostgresPublicReadRepository({ db: nonUuid.db } as never, new PublicReadCache());
    await nonUuidRepo.currentRelease();
    nonUuid.statements.length = 0;

    await expect(nonUuidRepo.getPanda("missing-panda")).resolves.toEqual({ kind: "not_found" });
    expect(nonUuid.statements).toHaveLength(1);
    expect(nonUuid.statements[0]?.sql).toContain("1 as priority");
    expect(nonUuid.statements[0]?.sql).toContain("2 as priority");
    expect(nonUuid.statements[0]?.sql).not.toContain("3 as priority");
    expect(nonUuid.statements[0]?.sql).not.toContain("panda_id =");

    const uuidHit = recordingDb((statement) => {
      const snapshotRows = baseSnapshotRows(statement);
      if (snapshotRows !== undefined) return snapshotRows;
      if (statement.includes("from public_read.pandas") && statement.includes("3 as priority")) {
        return [makePandaRow("hua-hua")];
      }
      if (statement.includes("as family_rows")) {
        return [{ family_rows: [], residency_rows: [], event_rows: [], media_rows: [] }];
      }
      return [];
    });
    const uuidRepo = new PostgresPublicReadRepository({ db: uuidHit.db } as never, new PublicReadCache());
    await uuidRepo.currentRelease();
    uuidHit.statements.length = 0;

    const found = await uuidRepo.getPanda(PANDA_ID);
    expect(found.kind).toBe("ok");
    expect(uuidHit.statements).toHaveLength(2);
    expect(uuidHit.statements[0]?.sql).toContain("1 as priority");
    expect(uuidHit.statements[0]?.sql).toContain("2 as priority");
    expect(uuidHit.statements[0]?.sql).toContain("3 as priority");
    expect(uuidHit.statements[0]?.sql).toContain("panda_id =");
    expect(uuidHit.statements[0]?.sql).not.toContain("panda_id::text");
  });

  it("stops after findPandaRow when controls.panda hides the panda, and runs 4 warm queries with relatives, evidence, takedowns, and json_agg timestamps", async () => {
    const takenDown = recordingDb((statement) => {
      const snapshotRows = baseSnapshotRows(statement, [
        { control_kind: "resource_takedown", resource_kind: "panda", resource_id: PANDA_ID, action: "apply" },
      ]);
      if (snapshotRows !== undefined) return snapshotRows;
      if (statement.includes("from public_read.pandas") && statement.includes("1 as priority")) {
        return [makePandaRow("hua-hua")];
      }
      return [];
    });
    const takenDownRepo = new PostgresPublicReadRepository({ db: takenDown.db } as never, new PublicReadCache());
    await takenDownRepo.currentRelease();
    takenDown.statements.length = 0;

    await expect(takenDownRepo.getPanda("hua-hua")).resolves.toEqual({ kind: "not_found" });
    expect(takenDown.statements).toHaveLength(1);

    const full = recordingDb((statement) => {
      const snapshotRows = baseSnapshotRows(statement, [
        { control_kind: "resource_takedown", resource_kind: "place", resource_id: HIDDEN_PLACE_ID, action: "apply" },
        { control_kind: "resource_takedown", resource_kind: "media", resource_id: "asset-hidden", action: "apply" },
        { control_kind: "resource_takedown", resource_kind: "evidence", resource_id: HIDDEN_SOURCE_ID, action: "apply" },
      ]);
      if (snapshotRows !== undefined) return snapshotRows;
      if (statement.includes("from public_read.pandas") && statement.includes("1 as priority")) {
        return [makePandaRow("hua-hua", [], { evidence_source_ids: [SOURCE_ID, HIDDEN_SOURCE_ID] })];
      }
      if (statement.includes("as family_rows")) {
        return [
          {
            family_rows: [
              {
                assertion_id: "a-1",
                child_id: PANDA_ID,
                parent_id: RELATIVE_ID,
                parent_role: "mother",
                source_ids: [SOURCE_ID],
              },
            ],
            residency_rows: [
              {
                residency_id: "r-hidden",
                panda_id: PANDA_ID,
                place_id: HIDDEN_PLACE_ID,
                residency_type: "primary",
                start_on: "2024-01-01",
                start_precision: "day",
                end_on: null,
                end_precision: null,
                status: "confirmed",
                source_ids: [],
              },
              {
                residency_id: "r-shown",
                panda_id: PANDA_ID,
                place_id: PLACE_ID,
                residency_type: "primary",
                start_on: "2023-01-01",
                start_precision: "day",
                end_on: null,
                end_precision: null,
                status: "confirmed",
                source_ids: [SOURCE_ID],
              },
            ],
            event_rows: [],
            media_rows: [
              makeMediaRow("asset-hidden", { display_order: 0 }),
              makeMediaRow("asset-shown", {
                display_order: 1,
                taken_at: "2026-01-15T12:00:00+00:00",
                source_id: SOURCE_ID,
              }),
            ],
          },
        ];
      }
      if (statement.includes('from "public_read"."pandas"')) {
        return [makePandaRow("cheng-gong", [], { panda_id: RELATIVE_ID })];
      }
      if (statement.includes('from "public_read"."evidence_sources"')) {
        return [
          {
            source_id: SOURCE_ID,
            publisher: "Pub",
            title: "Verified",
            url: "https://example.com/1",
            published_on: null,
            last_verified_on: "2026-01-15",
            language_tag: "zh",
            access_state: "public",
            evidence_tier: null,
            public_summary: null,
          },
        ];
      }
      return [];
    });
    const fullRepo = new PostgresPublicReadRepository({ db: full.db } as never, new PublicReadCache());
    await fullRepo.currentRelease();
    full.statements.length = 0;

    const detail = await fullRepo.getPanda("hua-hua");
    expect(detail.kind).toBe("ok");
    if (detail.kind !== "ok") return;
    expect(full.statements).toHaveLength(4);
    expect(detail.value.relatives.map((item) => item.pandaId)).toEqual([RELATIVE_ID]);
    expect(detail.value.residencies.map((item) => item.residencyId)).toEqual(["r-shown"]);
    expect(detail.value.media.map((item) => ({ assetId: item.assetId, takenAt: item.takenAt }))).toEqual([
      { assetId: "asset-shown", takenAt: "2026-01-15T12:00:00.000Z" },
    ]);
    expect(detail.value.evidence.map((item) => item.sourceId)).toEqual([SOURCE_ID]);
  });

  it("loads getPandaSummary in 1 warm query with full facts and cover fallback, and skips DB queries on takedown", async () => {
    const takenDown = recordingDb((statement) =>
      baseSnapshotRows(statement, [
        { control_kind: "resource_takedown", resource_kind: "panda", resource_id: PANDA_ID, action: "apply" },
      ]) ?? [],
    );
    const takenDownRepo = new PostgresPublicReadRepository({ db: takenDown.db } as never, new PublicReadCache());
    await takenDownRepo.currentRelease();
    takenDown.statements.length = 0;

    await expect(takenDownRepo.getPandaSummary(PANDA_ID)).resolves.toEqual({ kind: "not_found" });
    expect(takenDown.statements).toHaveLength(0);

    const birthplaceFact = {
      fieldKey: "birthplace",
      value: "Chengdu Research Base",
      status: "confirmed",
      lastVerifiedOn: "2026-01-15",
      conclusionVersion: 1,
    };
    const deliverable = recordingDb((statement) => {
      const snapshotRows = baseSnapshotRows(statement, [
        { control_kind: "resource_takedown", resource_kind: "media", resource_id: "asset-hidden", action: "apply" },
      ]);
      if (snapshotRows !== undefined) return snapshotRows;
      if (statement.includes("from public_read.pandas as p") && statement.includes("media_type like 'image/%'")) {
        return [
          {
            panda_id: PANDA_ID,
            canonical_slug: "hua-hua",
            legacy_slugs: [],
            names: [{ languageTag: "zh-Hans", nameKind: "official", value: "花花", isPrimary: true }],
            facts: [birthplaceFact],
            media_rows: [
              makeMediaRow("asset-hidden", { display_order: 0 }),
              makeMediaRow("asset-cover", { display_order: 1, taken_at: "2026-02-01T08:30:00+00:00" }),
            ],
          },
        ];
      }
      return [];
    });
    const deliverableRepo = new PostgresPublicReadRepository({ db: deliverable.db } as never, new PublicReadCache());
    await deliverableRepo.currentRelease();
    deliverable.statements.length = 0;

    const summary = await deliverableRepo.getPandaSummary(PANDA_ID);
    expect(deliverable.statements).toHaveLength(1);
    expect(summary).toMatchObject({
      kind: "ok",
      value: {
        panda: {
          pandaId: PANDA_ID,
          canonicalSlug: "hua-hua",
          facts: [birthplaceFact],
        },
        cover: {
          assetId: "asset-cover",
          objectKey: "pandas/asset-cover.webp",
          takenAt: "2026-02-01T08:30:00.000Z",
        },
      },
    });
  });

  it("prioritizes canonical place slug and falls back cleanly to legacy_slugs", async () => {
    const canonicalHit = recordingDb((statement) => {
      const snapshotRows = baseSnapshotRows(statement);
      if (snapshotRows !== undefined) return snapshotRows;
      if (statement.includes('from "public_read"."places"') && statement.includes('"slug" =')) {
        return [makePlaceRow("chengdu")];
      }
      return [];
    });
    const canonicalRepo = new PostgresPublicReadRepository(
      { db: canonicalHit.db } as never,
      new PublicReadCache(),
    );
    await expect(canonicalRepo.getPlace("chengdu")).resolves.toMatchObject({
      kind: "ok",
      value: { place: { slug: "chengdu" } },
    });
    const canonicalQueries = canonicalHit.statements.filter((item) =>
      item.sql.includes('from "public_read"."places"'),
    );
    expect(canonicalQueries).toHaveLength(1);
    expect(canonicalQueries[0]?.sql).toContain('"slug" =');

    const legacyHit = recordingDb((statement) => {
      const snapshotRows = baseSnapshotRows(statement);
      if (snapshotRows !== undefined) return snapshotRows;
      if (statement.includes('from "public_read"."places"') && statement.includes("legacy_slugs @>")) {
        return [makePlaceRow("chengdu", ["old-chengdu"])];
      }
      return [];
    });
    const legacyRepo = new PostgresPublicReadRepository({ db: legacyHit.db } as never, new PublicReadCache());
    await expect(legacyRepo.getPlace("old-chengdu")).resolves.toMatchObject({
      kind: "ok",
      value: { place: { slug: "chengdu" } },
    });
    const legacyQueries = legacyHit.statements.filter((item) =>
      item.sql.includes('from "public_read"."places"'),
    );
    expect(legacyQueries).toHaveLength(2);
    expect(legacyQueries[0]?.sql).toContain('"slug" =');
    expect(legacyQueries[1]?.sql).toContain("legacy_slugs @> array[");
  });

  it("uses DISTINCT ON (panda_id) and conditional takedown filters in listPandas media queries", async () => {
    const clean = recordingDb((statement) => baseSnapshotRows(statement) ?? []);
    const cleanRepo = new PostgresPublicReadRepository({ db: clean.db } as never, new PublicReadCache());
    await expect(cleanRepo.listPandas()).resolves.toMatchObject({ kind: "ok" });

    const cleanMedia = clean.statements.filter((item) => item.sql.includes('from "public_read"."media"'));
    expect(cleanMedia).toHaveLength(1);
    expect(cleanMedia[0]?.sql).toContain('select distinct on ("panda_id")');
    expect(cleanMedia[0]?.sql).toContain('order by "panda_id", "display_order", "asset_id"');
    expect(cleanMedia[0]?.sql).not.toContain("not in");

    const blockedAssetId = "00000000-0000-0000-0000-000000000099";
    const blockedPandaId = "00000000-0000-0000-0000-000000000098";
    const filtered = recordingDb((statement) => {
      if (statement.includes('"publication"."current_release"')) {
        return [{ release_id: RELEASE_ID, version: "2026.11.22.1", lifecycle_state: "sealed" }];
      }
      if (statement.includes('"publication"."delivery_control_events"')) {
        return [
          { control_kind: "resource_takedown", resource_kind: "media", resource_id: blockedAssetId, action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: blockedPandaId, action: "apply" },
        ];
      }
      return [];
    });
    const filteredRepo = new PostgresPublicReadRepository({ db: filtered.db } as never, new PublicReadCache());
    await expect(filteredRepo.listPandas()).resolves.toMatchObject({ kind: "ok" });

    const filteredMedia = filtered.statements.filter((item) => item.sql.includes('from "public_read"."media"'));
    expect(filteredMedia).toHaveLength(1);
    expect(filteredMedia[0]?.sql).toContain('select distinct on ("panda_id")');
    expect(filteredMedia[0]?.sql).toContain('"asset_id" not in');
    expect(filteredMedia[0]?.sql).toContain('"panda_id" not in');
    expect(filteredMedia[0]?.parameters).toContain(blockedAssetId);
    expect(filteredMedia[0]?.parameters).toContain(blockedPandaId);
  });

  it("projects explicit cover columns with DISTINCT ON, filters takedowns, and returns early when all IDs are blocked in listPandaCovers", async () => {
    const blockedAssetId = "00000000-0000-0000-0000-000000000099";
    const blockedPandaId = "00000000-0000-0000-0000-000000000098";
    const deliverablePandaId = PANDA_ID;

    const withControls = recordingDb((statement) => {
      if (statement.includes('"publication"."current_release"')) {
        return [{ release_id: RELEASE_ID, version: "2026.11.22.1", lifecycle_state: "sealed" }];
      }
      if (statement.includes('"publication"."delivery_control_events"')) {
        return [
          { control_kind: "resource_takedown", resource_kind: "media", resource_id: blockedAssetId, action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: blockedPandaId, action: "apply" },
        ];
      }
      return [];
    });
    const repo = new PostgresPublicReadRepository({ db: withControls.db } as never, new PublicReadCache());

    await expect(repo.listPandaCovers([deliverablePandaId, blockedPandaId])).resolves.toMatchObject({
      kind: "ok",
      value: { items: [] },
    });

    const coverQueries = withControls.statements.filter((item) => item.sql.includes('from "public_read"."media"'));
    expect(coverQueries).toHaveLength(1);
    const sqlText = coverQueries[0]?.sql ?? "";
    const selectClause = sqlText.slice(0, sqlText.indexOf('from "public_read"."media"'));
    expect(selectClause).toContain('select distinct on ("panda_id")');
    expect(selectClause).not.toContain("*");
    expect(selectClause).not.toContain('"release_id"');
    for (const column of [
      "asset_id",
      "panda_id",
      "source_id",
      "usage_role",
      "display_order",
      "object_key",
      "content_sha256",
      "media_type",
      "title",
      "creator",
      "copyright_text",
      "license",
      "attribution_text",
      "taken_at",
    ]) {
      expect(selectClause).toContain(`"${column}"`);
    }
    expect(sqlText).toContain('"asset_id" not in');
    expect(sqlText).toContain('"panda_id" not in');
    expect(sqlText).toContain('order by "panda_id", "display_order", "asset_id"');
    expect(coverQueries[0]?.parameters).toContain(deliverablePandaId);
    expect(coverQueries[0]?.parameters).toContain(blockedAssetId);
    expect(coverQueries[0]?.parameters).toContain(blockedPandaId);

    const beforeBlockedOnlyCount = withControls.statements.length;
    await expect(repo.listPandaCovers([blockedPandaId])).resolves.toMatchObject({
      kind: "ok",
      value: { items: [] },
    });
    const afterBlockedOnlyQueries = withControls.statements
      .slice(beforeBlockedOnlyCount)
      .filter((item) => item.sql.includes('from "public_read"."media"'));
    expect(afterBlockedOnlyQueries).toHaveLength(0);
  });

  it("uses DISTINCT ON (panda_id) and takedown filters in getInstitution media queries", async () => {
    const institutionId = "00000000-0000-0000-0000-000000000003";
    const blockedAssetId = "00000000-0000-0000-0000-000000000099";
    const blockedPandaId = "00000000-0000-0000-0000-000000000098";

    const recorded = recordingDb((statement) => {
      if (statement.includes('"publication"."current_release"')) {
        return [{ release_id: RELEASE_ID, version: "2026.11.22.1", lifecycle_state: "sealed" }];
      }
      if (statement.includes('"publication"."delivery_control_events"')) {
        return [
          { control_kind: "resource_takedown", resource_kind: "media", resource_id: blockedAssetId, action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: blockedPandaId, action: "apply" },
        ];
      }
      if (statement.includes('from "public_read"."institutions"')) {
        return [
          {
            release_id: RELEASE_ID,
            institution_id: institutionId,
            slug: "chengdu",
            name_zh: "成都基地",
            name_en: "Chengdu Base",
            country_code: "CN",
            profile: null,
          },
        ];
      }
      if (statement.includes('from "public_read"."places"')) {
        return [makePlaceRow("chengdu-sun")];
      }
      if (statement.includes('from "public_read"."residencies"')) {
        return [
          {
            residency_id: "r1",
            panda_id: PANDA_ID,
            place_id: PLACE_ID,
            residency_type: "primary",
            start_on: "2024-01-01",
            start_precision: "day",
            end_on: null,
          },
        ];
      }
      if (statement.includes('from "public_read"."pandas"')) {
        return [makePandaRow("hua-hua")];
      }
      return [];
    });
    const repo = new PostgresPublicReadRepository({ db: recorded.db } as never, new PublicReadCache());

    await expect(repo.getInstitution("chengdu")).resolves.toMatchObject({ kind: "ok" });

    const mediaQueries = recorded.statements.filter((item) => item.sql.includes('from "public_read"."media"'));
    expect(mediaQueries).toHaveLength(1);
    expect(mediaQueries[0]?.sql).toContain('select distinct on ("panda_id")');
    expect(mediaQueries[0]?.sql).toContain('"asset_id" not in');
    expect(mediaQueries[0]?.sql).toContain('"panda_id" not in');
    expect(mediaQueries[0]?.sql).toContain('order by "panda_id", "display_order", "asset_id"');
    expect(mediaQueries[0]?.parameters).toContain(blockedAssetId);
    expect(mediaQueries[0]?.parameters).toContain(blockedPandaId);
  });

  it("ignores non-UUID takedown resource_id values in SQL media exclusion filters", async () => {
    const validBlockedAssetId = "00000000-0000-0000-0000-000000000099";
    const recorded = recordingDb((statement) => {
      if (statement.includes('"publication"."current_release"')) {
        return [{ release_id: RELEASE_ID, version: "2026.11.22.1", lifecycle_state: "sealed" }];
      }
      if (statement.includes('"publication"."delivery_control_events"')) {
        return [
          { control_kind: "resource_takedown", resource_kind: "media", resource_id: "asset-blocked", action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "media", resource_id: validBlockedAssetId, action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "panda-hidden", action: "apply" },
        ];
      }
      return [];
    });
    const repo = new PostgresPublicReadRepository({ db: recorded.db } as never, new PublicReadCache());

    await expect(repo.listPandaCovers([PANDA_ID])).resolves.toMatchObject({ kind: "ok", value: { items: [] } });

    const mediaQueries = recorded.statements.filter((item) => item.sql.includes('from "public_read"."media"'));
    expect(mediaQueries).toHaveLength(1);
    expect(mediaQueries[0]?.sql).toContain('"asset_id" not in');
    expect(mediaQueries[0]?.sql).not.toContain('"panda_id" not in');
    expect(mediaQueries[0]?.parameters).toContain(validBlockedAssetId);
    expect(mediaQueries[0]?.parameters).not.toContain("asset-blocked");
    expect(mediaQueries[0]?.parameters).not.toContain("panda-hidden");
  });
});
