import {
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type CompiledQuery,
  type DatabaseConnection,
  type Driver,
} from "kysely";
import { describe, expect, it } from "vitest";

import { contentKind, renderContentReport, writeContent, writePandaEnrichment } from "../src/content-command.js";
import type { Database } from "../src/platform/database/database.types.js";

const noDatabase = {} as Kysely<Database>;

interface RecordedStatement {
  sql: string;
  parameters: readonly unknown[];
}

function recordingDb(rowsFor: (statement: CompiledQuery) => unknown[]) {
  const statements: RecordedStatement[] = [];
  const connection: DatabaseConnection = {
    executeQuery: <R>(compiled: CompiledQuery) => {
      statements.push({ sql: compiled.sql, parameters: compiled.parameters });
      return Promise.resolve({ rows: rowsFor(compiled) as R[] });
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

function enrichmentDoc(lifeEvents?: unknown[]) {
  return {
    version: "2026.12.20.1",
    updatedAt: "2026-12-20T12:00:00+08:00",
    sources: [
      {
        key: "official-a",
        publisher: "Official Zoo",
        title: "Notice A",
        url: "https://example.org/a",
        lastVerifiedOn: "2026-12-20",
        languageTag: "zh-CN",
        accessState: "accessible",
      },
      {
        key: "official-b",
        publisher: "Official Zoo",
        title: "Notice B",
        url: "https://example.org/b",
        lastVerifiedOn: "2026-12-20",
        languageTag: "en",
        accessState: "accessible",
      },
    ],
    items: [
      {
        pandaSlug: "le-bao",
        ...(lifeEvents === undefined
          ? {
              facts: [
                {
                  fieldKey: "sex",
                  value: "male",
                  certainty: "confirmed",
                  lastVerifiedOn: "2026-12-20",
                  sourceKeys: ["official-a"],
                },
              ],
            }
          : { lifeEvents }),
      },
    ],
  };
}

const sampleEvent = {
  eventKey: "transfer-everland-2016",
  eventType: "transfer",
  eventStatus: "completed",
  occurredPrecision: "day",
  occurredOn: "2016-03-03",
  fromPlaceSlug: "dujiangyan-base",
  toPlaceSlug: "everland",
  summary: "乐宝从都江堰基地前往爱宝乐园。",
  sourceKeys: ["official-b", "official-a"],
};

const PANDA_ID = "00000000-0000-4000-8000-000000000001";
const FROM_PLACE_ID = "00000000-0000-4000-8000-000000000101";
const TO_PLACE_ID = "00000000-0000-4000-8000-000000000102";
const EVENT_ID = "ev:panda-enrichment:le-bao:transfer-everland-2016";

function baseRowsFor(statement: CompiledQuery): unknown[] | undefined {
  if (statement.sql.includes('from "panda"."slugs"')) {
    return [{ slug: "le-bao", panda_id: PANDA_ID }];
  }
  if (statement.sql.includes('from "place"."places"')) {
    return [
      { slug: "dujiangyan-base", place_id: FROM_PLACE_ID, place_type: "facility" },
      { slug: "everland", place_id: TO_PLACE_ID, place_type: "facility" },
    ];
  }
  return undefined;
}

describe("curation.content", () => {
  it("picks what to write from the manifest path and refuses any other file", () => {
    expect(contentKind("data/curation/venue-news/venue-news.json")).toBe("venue-news");
    expect(contentKind("data/curation/panda-news/panda-news.json")).toBe("panda-news");
    expect(contentKind("./data/curation/overseas-status/overseas-status.json")).toBe("overseas-status");
    expect(contentKind(String.raw`data\curation\institutions\institutions.json`)).toBe("institutions");
    expect(contentKind(String.raw`data\curation\panda-enrichment\top-pandas.json`)).toBe("panda-enrichment");
    expect(() => contentKind("data/curation/learning/learning.json")).toThrow(/not data/);
  });

  it("refuses a document the API would refuse before touching the database", async () => {
    await expect(writeContent(noDatabase, "venue-news", { version: "v", items: [{ id: "a" }] })).rejects.toThrow();
    await expect(writeContent(noDatabase, "venue-news", { items: [] })).rejects.toThrow(/version/);
    await expect(writeContent(noDatabase, "institutions", { institutions: [{}] })).rejects.toThrow(/slug/);
    await expect(
      writeContent(noDatabase, "institutions", {
        institutions: [
          {
            slug: "bad-zoo",
            nameEn: "Bad Zoo",
            profile: { kind: "aquarium", verifiedOn: "2026-11-22", sourceUrls: ["https://example.com"] },
          },
        ],
      }),
    ).rejects.toThrow(/institution kind/);
    await expect(
      writeContent(noDatabase, "institutions", {
        institutions: [
          {
            slug: "bad-guide-zoo",
            nameEn: "Bad Guide Zoo",
            profile: { kind: "zoo", verifiedOn: "2026-11-22", sourceUrls: ["https://example.com"] },
            places: [
              {
                slug: "bad-guide-zoo",
                visitGuide: { tips: [{ topic: "invalid", text: { en: "x" } }], verifiedOn: "2026-11-22", sourceUrls: ["https://example.com"] },
              },
            ],
          },
        ],
      }),
    ).rejects.toThrow(/unknown topic/);
    await expect(
      writeContent(noDatabase, "panda-enrichment", {
        version: "bad",
        updatedAt: "2026-11-22T18:00:00+08:00",
        sources: [],
        items: [],
      }),
    ).rejects.toThrow(/version/);
  });

  it("tells the owner to publish a release after institutions or panda-enrichment", () => {
    const markdown = renderContentReport({ kind: "institutions", outcome: "written", counts: { institutions: 5, places: 6, merged: 0 } });
    expect(markdown).toContain("| places | 6 |");
    expect(markdown).toContain("release.publish");

    const enrichmentMarkdown = renderContentReport({
      kind: "panda-enrichment",
      version: "2026.11.22.1",
      outcome: "written",
      counts: { items: 65, sources: 42, factsWritten: 120 },
    });
    expect(enrichmentMarkdown).toContain("## panda-enrichment 2026.11.22.1: written");
    expect(enrichmentMarkdown).toContain("| items | 65 |");
    expect(enrichmentMarkdown).toContain("release.publish");
  });

  it("rejects unknown or non-facility lifeEvents place slugs before writing", async () => {
    const missingDb = recordingDb((statement) => {
      if (statement.sql.includes('from "panda"."slugs"')) return [{ slug: "le-bao", panda_id: PANDA_ID }];
      if (statement.sql.includes('from "place"."places"')) {
        return [{ slug: "dujiangyan-base", place_id: FROM_PLACE_ID, place_type: "facility" }];
      }
      return [];
    });

    await expect(writePandaEnrichment(missingDb.db, enrichmentDoc([sampleEvent]))).rejects.toThrow(
      /missing facility places \(everland\)/,
    );
    expect(missingDb.statements.some((s) => s.sql.includes("insert into"))).toBe(false);

    const nonFacilityDb = recordingDb((statement) => {
      if (statement.sql.includes('from "panda"."slugs"')) return [{ slug: "le-bao", panda_id: PANDA_ID }];
      if (statement.sql.includes('from "place"."places"')) {
        return [
          { slug: "dujiangyan-base", place_id: FROM_PLACE_ID, place_type: "facility" },
          { slug: "everland", place_id: TO_PLACE_ID, place_type: "country" },
        ];
      }
      return [];
    });

    await expect(writePandaEnrichment(nonFacilityDb.db, enrichmentDoc([sampleEvent]))).rejects.toThrow(
      /non-facility places \(everland\)/,
    );
    expect(nonFacilityDb.statements.some((s) => s.sql.includes("insert into"))).toBe(false);
  });

  it("inserts a new life event with deterministic id, subject participant, and sources", async () => {
    const { db, statements } = recordingDb((statement) => {
      const base = baseRowsFor(statement);
      if (base !== undefined) return base;
      return [];
    });

    const report = await writePandaEnrichment(db, enrichmentDoc([sampleEvent]));
    expect(report).toMatchObject({
      kind: "panda-enrichment",
      version: "2026.12.20.1",
      outcome: "written",
      counts: {
        items: 1,
        sources: 2,
        eventsWritten: 1,
        eventsUnchanged: 0,
      },
    });

    const eventInsert = statements.find((s) => s.sql.includes('insert into "life_history"."events"'));
    expect(eventInsert?.parameters).toEqual([
      EVENT_ID,
      "transfer",
      "completed",
      "2016-03-03",
      "day",
      FROM_PLACE_ID,
      TO_PLACE_ID,
      sampleEvent.summary,
      "transfer",
      "completed",
      "2016-03-03",
      "day",
      FROM_PLACE_ID,
      TO_PLACE_ID,
      sampleEvent.summary,
    ]);

    const participantInsert = statements.find((s) =>
      s.sql.includes('insert into "life_history"."event_participants"'),
    );
    expect(participantInsert?.parameters).toEqual([EVENT_ID, PANDA_ID, "subject"]);

    const sourceInsert = statements.find((s) => s.sql.includes('insert into "life_history"."event_sources"'));
    expect(sourceInsert?.parameters).toEqual([
      EVENT_ID,
      "src:panda-enrichment:official-a",
      EVENT_ID,
      "src:panda-enrichment:official-b",
    ]);
  });

  it("reports eventsUnchanged and skips event writes when existing row matches", async () => {
    const { db, statements } = recordingDb((statement) => {
      const base = baseRowsFor(statement);
      if (base !== undefined) return base;
      if (statement.sql.includes('from "life_history"."events"')) {
        return [
          {
            event_id: EVENT_ID,
            event_type: "transfer",
            event_status: "completed",
            occurred_on: "2016-03-03",
            occurred_precision: "day",
            from_place_id: FROM_PLACE_ID,
            to_place_id: TO_PLACE_ID,
            summary: sampleEvent.summary,
          },
        ];
      }
      if (statement.sql.includes('from "life_history"."event_participants"')) {
        return [{ panda_id: PANDA_ID, participant_role: "subject" }];
      }
      if (statement.sql.includes('from "life_history"."event_sources"')) {
        return [
          { source_id: "src:panda-enrichment:official-b" },
          { source_id: "src:panda-enrichment:official-a" },
        ];
      }
      return [];
    });

    const report = await writePandaEnrichment(db, enrichmentDoc([sampleEvent]));
    expect(report.outcome).toBe("already current");
    expect(report.counts.eventsWritten).toBe(0);
    expect(report.counts.eventsUnchanged).toBe(1);
    expect(statements.some((s) => s.sql.includes('insert into "life_history"."events"'))).toBe(false);
    expect(statements.some((s) => s.sql.includes('insert into "life_history"."event_participants"'))).toBe(false);
    expect(statements.some((s) => s.sql.includes('delete from "life_history"."event_sources"'))).toBe(false);
  });

  it("updates event and syncs only changed event_sources or missing participant", async () => {
    const fieldUpdateDb = recordingDb((statement) => {
      const base = baseRowsFor(statement);
      if (base !== undefined) return base;
      if (statement.sql.includes('from "life_history"."events"')) {
        return [
          {
            event_id: EVENT_ID,
            event_type: "transfer",
            event_status: "announced",
            occurred_on: "2016-03-03",
            occurred_precision: "day",
            from_place_id: FROM_PLACE_ID,
            to_place_id: TO_PLACE_ID,
            summary: sampleEvent.summary,
          },
        ];
      }
      if (statement.sql.includes('from "life_history"."event_participants"')) {
        return [{ panda_id: PANDA_ID, participant_role: "subject" }];
      }
      if (statement.sql.includes('from "life_history"."event_sources"')) {
        return [
          { source_id: "src:panda-enrichment:official-a" },
          { source_id: "src:panda-enrichment:official-b" },
        ];
      }
      return [];
    });

    const fieldReport = await writePandaEnrichment(fieldUpdateDb.db, enrichmentDoc([sampleEvent]));
    expect(fieldReport.outcome).toBe("written");
    expect(fieldReport.counts.eventsWritten).toBe(1);
    expect(fieldUpdateDb.statements.some((s) => s.sql.includes('insert into "life_history"."events"'))).toBe(true);
    expect(
      fieldUpdateDb.statements.some((s) => s.sql.includes('insert into "life_history"."event_participants"')),
    ).toBe(false);
    expect(fieldUpdateDb.statements.some((s) => s.sql.includes('delete from "life_history"."event_sources"'))).toBe(
      false,
    );

    const sourceSyncDb = recordingDb((statement) => {
      const base = baseRowsFor(statement);
      if (base !== undefined) return base;
      if (statement.sql.includes('from "life_history"."events"')) {
        return [
          {
            event_id: EVENT_ID,
            event_type: "transfer",
            event_status: "completed",
            occurred_on: "2016-03-03",
            occurred_precision: "day",
            from_place_id: FROM_PLACE_ID,
            to_place_id: TO_PLACE_ID,
            summary: sampleEvent.summary,
          },
        ];
      }
      if (statement.sql.includes('from "life_history"."event_participants"')) {
        return [];
      }
      if (statement.sql.includes('from "life_history"."event_sources"')) {
        return [{ source_id: "src:panda-enrichment:official-a" }];
      }
      return [];
    });

    const sourceReport = await writePandaEnrichment(sourceSyncDb.db, enrichmentDoc([sampleEvent]));
    expect(sourceReport.outcome).toBe("written");
    expect(sourceReport.counts.eventsWritten).toBe(1);
    expect(sourceSyncDb.statements.some((s) => s.sql.includes('insert into "life_history"."events"'))).toBe(true);
    expect(
      sourceSyncDb.statements.some((s) => s.sql.includes('insert into "life_history"."event_participants"')),
    ).toBe(true);
    expect(sourceSyncDb.statements.some((s) => s.sql.includes('delete from "life_history"."event_sources"'))).toBe(
      true,
    );
  });

  it("keeps items without lifeEvents backwards compatible", async () => {
    const { db } = recordingDb((statement) => {
      const base = baseRowsFor(statement);
      if (base !== undefined) return base;
      if (statement.sql.includes('from "panda"."fact_conclusions"')) {
        return [{ conclusion_id: "c1", value_json: "male", status: "confirmed", superseded_values_json: [] }];
      }
      if (statement.sql.includes('from "panda"."fact_conclusion_assertions"')) {
        return [{ source_id: "src:panda-enrichment:official-a" }];
      }
      return [];
    });

    const report = await writePandaEnrichment(db, enrichmentDoc(undefined));
    expect(report.outcome).toBe("already current");
    expect(report.counts.factsUnchanged).toBe(1);
    expect(report.counts.eventsWritten).toBe(0);
    expect(report.counts.eventsUnchanged).toBe(0);
  });
});
