import { describe, expect, it } from "vitest";

import { acceptAnalyticsEvent } from "../src/modules/analytics/application/analytics-events.js";
import {
  ANALYTICS_UNAUTHENTICATED_RETENTION_DAYS,
  AnalyticsApplication,
  type AnalyticsRecord,
  MAX_ANALYTICS_RETENTION_BATCH_SIZE,
} from "../src/modules/analytics/application/analytics.application.js";
import { PostgresAnalyticsRepository } from "../src/modules/analytics/infrastructure/postgres-analytics.repository.js";
import { Kysely, PostgresAdapter, PostgresIntrospector, PostgresQueryCompiler } from "kysely";
import type { DatabaseService } from "../src/platform/database/database.service.js";

const NOW = new Date("2026-12-07T12:00:00Z");
const ID = "6f1c2c3e-8b7a-4d5e-9f00-112233445566";

describe("acceptAnalyticsEvent", () => {
  it("keeps an allowed event with allowed properties", () => {
    expect(
      acceptAnalyticsEvent(
        { id: ID, name: "panda_view", occurredAt: "2026-12-07T11:59:00Z", properties: { slug: "he-hua", source: "today" } },
        NOW,
      ),
    ).toEqual({
      id: ID,
      name: "panda_view",
      occurredAt: new Date("2026-12-07T11:59:00Z"),
      properties: { slug: "he-hua", source: "today" },
    });
  });

  it("drops an unknown event name", () => {
    expect(acceptAnalyticsEvent({ id: ID, name: "page_scroll", occurredAt: NOW.toISOString() }, NOW)).toBeNull();
  });

  it("drops an event that carries a property the event does not allow", () => {
    expect(
      acceptAnalyticsEvent({ id: ID, name: "app_open", occurredAt: NOW.toISOString(), properties: { city: "chengdu" } }, NOW),
    ).toBeNull();
  });

  it.each([["花花"], ["I love this panda"], ["A-Upper"], [""], [42]])("drops free text or non-token value %j", (slug) => {
    expect(
      acceptAnalyticsEvent({ id: ID, name: "panda_follow", occurredAt: NOW.toISOString(), properties: { slug } }, NOW),
    ).toBeNull();
  });

  it("checks boolean properties by type", () => {
    const answer = (correct: unknown) =>
      acceptAnalyticsEvent({ id: ID, name: "guess_answer", occurredAt: NOW.toISOString(), properties: { correct } }, NOW);
    expect(answer(true)?.properties).toEqual({ correct: true });
    expect(answer("true")).toBeNull();
  });

  it("drops events older than 30 days or more than a day ahead", () => {
    const at = (occurredAt: string) => acceptAnalyticsEvent({ id: ID, name: "app_open", occurredAt }, NOW);
    expect(at("2026-11-08T12:00:00Z")).not.toBeNull();
    expect(at("2026-11-07T11:00:00Z")).toBeNull();
    expect(at("2026-12-08T11:00:00Z")).not.toBeNull();
    expect(at("2026-12-08T13:00:00Z")).toBeNull();
    expect(at("not a date")).toBeNull();
  });

  it("does not treat inherited object keys as event names", () => {
    expect(acceptAnalyticsEvent({ id: ID, name: "constructor", occurredAt: NOW.toISOString() }, NOW)).toBeNull();
  });
});

describe("AnalyticsApplication", () => {
  function application() {
    const records: AnalyticsRecord[] = [];
    const pruneCalls: Array<{ cutoff: Date; batchSize: number }> = [];
    const app = new AnalyticsApplication({
      record: (input) => {
        records.push(input);
        return Promise.resolve();
      },
      pruneExpiredUnauthenticatedEvents: (cutoff, batchSize) => {
        pruneCalls.push({ cutoff, batchSize });
        return Promise.resolve({ deleted: 0 });
      },
    });
    return { app, records, pruneCalls };
  }

  const batch = {
    installId: "0a0b0c0d-0000-4000-8000-000000000001",
    platform: "ios" as const,
    appVersion: "1.4.0",
    events: [
      { id: ID, name: "app_open", occurredAt: NOW.toISOString() },
      { id: "6f1c2c3e-8b7a-4d5e-9f00-112233445567", name: "unknown_event", occurredAt: NOW.toISOString() },
    ],
  };

  it("stores accepted events with the account and counts the rejected ones", async () => {
    const { app, records } = application();
    await expect(app.record(batch, "acct-1", NOW)).resolves.toEqual({ accepted: 1, rejected: 1 });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ installId: batch.installId, accountId: "acct-1", platform: "ios" });
    expect(records[0]?.events.map((event) => event.name)).toEqual(["app_open"]);
  });

  it("writes nothing when every event is rejected", async () => {
    const { app, records } = application();
    await expect(app.record({ ...batch, events: [batch.events[1]!] }, null, NOW)).resolves.toEqual({
      accepted: 0,
      rejected: 1,
    });
    expect(records).toHaveLength(0);
  });

  it("forwards a valid retention cutoff and bounded batch size", async () => {
    const { app, pruneCalls } = application();
    const cutoff = new Date(NOW.getTime() - ANALYTICS_UNAUTHENTICATED_RETENTION_DAYS * 86_400_000);
    await expect(app.pruneExpiredUnauthenticatedEvents(cutoff, 500)).resolves.toEqual({ deleted: 0 });
    expect(pruneCalls).toEqual([{ cutoff, batchSize: 500 }]);
  });

  it("rejects invalid retention cutoffs or out-of-range batch sizes", async () => {
    const { app, pruneCalls } = application();
    const cutoff = new Date(NOW.getTime() - ANALYTICS_UNAUTHENTICATED_RETENTION_DAYS * 86_400_000);
    await expect(app.pruneExpiredUnauthenticatedEvents(new Date("invalid"), 500)).rejects.toThrow(/cutoff/i);
    await expect(app.pruneExpiredUnauthenticatedEvents(cutoff, 0)).rejects.toThrow(/batch size/i);
    await expect(
      app.pruneExpiredUnauthenticatedEvents(cutoff, MAX_ANALYTICS_RETENTION_BATCH_SIZE + 1),
    ).rejects.toThrow(/batch size/i);
    await expect(app.pruneExpiredUnauthenticatedEvents(cutoff, 1.5)).rejects.toThrow(/batch size/i);
    expect(pruneCalls).toHaveLength(0);
  });
});

interface StoredEvent {
  eventId: string;
  accountId: string | null;
  receivedAt: Date;
}

class InMemoryRetentionRepository {
  public constructor(private readonly rows: StoredEvent[]) {}

  public record(): Promise<void> {
    return Promise.resolve();
  }

  public pruneExpiredUnauthenticatedEvents(cutoff: Date, batchSize: number): Promise<{ deleted: number }> {
    const eligible = this.rows
      .filter((row) => row.accountId === null && row.receivedAt.getTime() < cutoff.getTime())
      .sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime())
      .slice(0, batchSize);
    const deleteIds = new Set(eligible.map((row) => row.eventId));
    const remaining = this.rows.filter((row) => !deleteIds.has(row.eventId));
    this.rows.length = 0;
    this.rows.push(...remaining);
    return Promise.resolve({ deleted: deleteIds.size });
  }
}

describe("analytics unauthenticated 90-day retention", () => {
  const dayMs = 86_400_000;
  const cutoff = new Date(NOW.getTime() - 90 * dayMs);

  it("deletes unauthenticated events older than 90 days while keeping recent and authenticated rows", async () => {
    const rows: StoredEvent[] = [
      { eventId: "old-unauth-1", accountId: null, receivedAt: new Date(cutoff.getTime() - 1_000) },
      { eventId: "old-unauth-2", accountId: null, receivedAt: new Date(cutoff.getTime() - 10 * dayMs) },
      { eventId: "boundary-unauth", accountId: null, receivedAt: new Date(cutoff.getTime()) },
      { eventId: "recent-unauth", accountId: null, receivedAt: new Date(cutoff.getTime() + dayMs) },
      { eventId: "old-auth", accountId: "acct-1", receivedAt: new Date(cutoff.getTime() - 30 * dayMs) },
    ];
    const app = new AnalyticsApplication(new InMemoryRetentionRepository(rows));

    await expect(app.pruneExpiredUnauthenticatedEvents(cutoff, 500)).resolves.toEqual({ deleted: 2 });
    expect(rows.map((row) => row.eventId)).toEqual(["boundary-unauth", "recent-unauth", "old-auth"]);
  });

  it("respects the bounded batch size oldest-first and is idempotent when no rows remain", async () => {
    const rows: StoredEvent[] = [
      { eventId: "d120", accountId: null, receivedAt: new Date(NOW.getTime() - 120 * dayMs) },
      { eventId: "d110", accountId: null, receivedAt: new Date(NOW.getTime() - 110 * dayMs) },
      { eventId: "d100", accountId: null, receivedAt: new Date(NOW.getTime() - 100 * dayMs) },
      { eventId: "d95-auth", accountId: "acct-1", receivedAt: new Date(NOW.getTime() - 95 * dayMs) },
    ];
    const app = new AnalyticsApplication(new InMemoryRetentionRepository(rows));

    await expect(app.pruneExpiredUnauthenticatedEvents(cutoff, 2)).resolves.toEqual({ deleted: 2 });
    expect(rows.map((row) => row.eventId)).toEqual(["d100", "d95-auth"]);

    await expect(app.pruneExpiredUnauthenticatedEvents(cutoff, 2)).resolves.toEqual({ deleted: 1 });
    expect(rows.map((row) => row.eventId)).toEqual(["d95-auth"]);

    await expect(app.pruneExpiredUnauthenticatedEvents(cutoff, 2)).resolves.toEqual({ deleted: 0 });
    expect(rows.map((row) => row.eventId)).toEqual(["d95-auth"]);
  });

  it("compiles PostgresAnalyticsRepository.pruneExpiredUnauthenticatedEvents with guarded outer DELETE and bounded subquery", async () => {
    const queries: Array<{ sql: string; parameters: readonly unknown[] }> = [];
    const db = new Kysely<DatabaseService["db"] extends Kysely<infer S> ? S : never>({
      dialect: {
        createAdapter: () => new PostgresAdapter(),
        createDriver: () => ({
          init: () => Promise.resolve(),
          beginTransaction: () => Promise.resolve(),
          commitTransaction: () => Promise.resolve(),
          rollbackTransaction: () => Promise.resolve(),
          releaseConnection: () => Promise.resolve(),
          destroy: () => Promise.resolve(),
          acquireConnection: () =>
            Promise.resolve({
              executeQuery: (compiled: { sql: string; parameters: readonly unknown[] }) => {
                queries.push({ sql: compiled.sql, parameters: compiled.parameters });
                return Promise.resolve({ rows: [], numAffectedRows: 3n });
              },
              streamQuery: () => {
                throw new Error("not used");
              },
            }),
        }),
        createIntrospector: (database) => new PostgresIntrospector(database),
        createQueryCompiler: () => new PostgresQueryCompiler(),
      },
    });
    const repo = new PostgresAnalyticsRepository({ db } as never);
    await expect(repo.pruneExpiredUnauthenticatedEvents(cutoff, 500)).resolves.toEqual({ deleted: 3 });

    expect(queries).toHaveLength(1);
    const compiled = queries[0]!;
    expect(compiled.sql).toBe(
      `delete from "engagement"."analytics_events" where "account_id" is null and "received_at" < $1 and "event_id" in (select "event_id" from "engagement"."analytics_events" where "account_id" is null and "received_at" < $2 order by "received_at" limit $3)`,
    );
    expect(compiled.parameters).toEqual([cutoff, cutoff, 500]);
  });
});
