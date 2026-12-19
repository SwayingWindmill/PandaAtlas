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

import { PostgresEngagementNotificationQuery } from "../src/modules/engagement/infrastructure/postgres-engagement-notification.query.js";
import { PostgresIdentityRepository } from "../src/modules/identity/infrastructure/postgres-identity.repository.js";
import { NotificationEventConsumerService } from "../src/modules/notification/infrastructure/notification-event-consumer.service.js";
import type { DatabaseService, DatabaseTransaction } from "../src/platform/database/database.service.js";
import type { Database } from "../src/platform/database/database.types.js";
import type {
  IntegrationEventConsumer,
  IntegrationEventConsumerDefinition,
  IntegrationEventHandled,
} from "../src/platform/integration/integration-event-consumer.js";
import type { IntegrationEvent } from "../src/platform/integration/integration-event.types.js";
import { IntegrationOutboxService } from "../src/platform/integration/integration-outbox.service.js";
import { PgmqService } from "../src/platform/integration/pgmq.service.js";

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

function makeUuid(prefix: string, index: number): string {
  return `${prefix}-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

interface FollowerFixture {
  accountId: string;
  emailPref?: boolean;
  pushPref?: boolean;
  email?: string | null;
  hasActiveDevice: boolean;
}

function runProjectWithFixtures(
  followers: readonly FollowerFixture[],
  options: {
    alreadyInsertedAccountIds?: ReadonlySet<string>;
    event?: IntegrationEvent;
    favoritePairs?: ReadonlyArray<{ account_id: string; panda_id: string }>;
  } = {},
) {
  const alreadyInserted = options.alreadyInsertedAccountIds ?? new Set<string>();
  const followerById = new Map(followers.map((f) => [f.accountId, f]));

  const { db, statements } = recordingDb((compiled) => {
    const query = compiled.sql;
    if (query.includes('from "engagement"."favorites"')) {
      if (options.favoritePairs !== undefined) {
        return [...options.favoritePairs];
      }
      return followers.map((f) => ({ account_id: f.accountId }));
    }
    if (query.includes('insert into "notification"."messages"')) {
      // Columns per row: source_event_id, account_id, category, content, correlation_id
      const rows: Array<{ message_id: string; account_id: string }> = [];
      for (let i = 0; i < compiled.parameters.length; i += 5) {
        const accountId = String(compiled.parameters[i + 1]);
        if (alreadyInserted.has(accountId)) continue;
        rows.push({
          message_id: makeUuid("11111111", rows.length + 1),
          account_id: accountId,
        });
      }
      return rows;
    }
    if (query.includes('from "notification"."channel_preferences"')) {
      const rows: Array<{ account_id: string; channel: string; enabled: boolean }> = [];
      for (const follower of followers) {
        if (follower.emailPref !== undefined) {
          rows.push({ account_id: follower.accountId, channel: "email", enabled: follower.emailPref });
        }
        if (follower.pushPref !== undefined) {
          rows.push({ account_id: follower.accountId, channel: "push", enabled: follower.pushPref });
        }
      }
      return rows;
    }
    if (query.includes('from "identity"."accounts"')) {
      const rows: Array<{ account_id: string; email: string }> = [];
      for (const param of compiled.parameters) {
        if (typeof param !== "string") continue;
        const follower = followerById.get(param);
        if (follower?.email !== undefined && follower.email !== null) {
          rows.push({ account_id: follower.accountId, email: follower.email });
        }
      }
      return rows;
    }
    if (query.includes('from "notification"."device_tokens"')) {
      const rows: Array<{ account_id: string }> = [];
      for (const param of compiled.parameters) {
        if (typeof param !== "string") continue;
        const follower = followerById.get(param);
        if (follower?.hasActiveDevice) {
          rows.push({ account_id: follower.accountId });
        }
      }
      return rows;
    }
    if (query.includes('insert into "notification"."provider_jobs"')) {
      // Columns per row: message_id, channel, correlation_id
      const rows: Array<{ job_id: string }> = [];
      for (let i = 0; i < compiled.parameters.length; i += 3) {
        rows.push({ job_id: makeUuid("22222222", rows.length + 1) });
      }
      return rows;
    }
    if (query.includes("pgmq.send_batch")) {
      const payloads = JSON.parse(String(compiled.parameters[1])) as unknown[];
      return payloads.map((_, index) => ({ msg_id: String(index + 1) }));
    }
    if (query.includes('insert into "integration"."outbox_events"')) {
      // 11 columns per row
      const rows: Array<{ event_id: string }> = [];
      for (let i = 0; i < compiled.parameters.length; i += 11) {
        rows.push({ event_id: makeUuid("33333333", rows.length + 1) });
      }
      return rows;
    }
    return [];
  });

  let capturedDefinition: IntegrationEventConsumerDefinition | undefined;
  const fakeConsumer = {
    processBatch: (definition: IntegrationEventConsumerDefinition) => {
      capturedDefinition = definition;
      return Promise.resolve({
        received: 0,
        processed: 0,
        ignored: 0,
        duplicates: 0,
        failed: 0,
        deadLettered: 0,
        counts: {},
      });
    },
  } as unknown as IntegrationEventConsumer;

  const service = new NotificationEventConsumerService(
    fakeConsumer,
    new IntegrationOutboxService(),
    new PgmqService(),
    new PostgresEngagementNotificationQuery(),
    new PostgresIdentityRepository({ db } as unknown as DatabaseService),
  );

  const event: IntegrationEvent = options.event ?? {
    eventId: makeUuid("aaaaaaaa", 1),
    eventType: "news.panda_item.published",
    eventVersion: 1,
    sourceContext: "news",
    aggregateType: "news_item",
    aggregateId: "news-1",
    correlationId: makeUuid("bbbbbbbb", 1),
    occurredAt: new Date("2026-12-19T00:00:00.000Z"),
    payload: {
      pandaId: makeUuid("cccccccc", 1),
      pandaSlug: "hua-hua",
      pandaName: "花花",
      title: "花花吃竹笋",
    },
  };

  return {
    statements,
    execute: async (): Promise<IntegrationEventHandled> => {
      await service.processBatch(1);
      if (capturedDefinition === undefined) {
        throw new Error("Consumer definition was not registered");
      }
      return capturedDefinition.handle(db as unknown as DatabaseTransaction, event);
    },
  };
}

function buildMixedFollowers(count: number): FollowerFixture[] {
  return Array.from({ length: count }, (_, idx) => {
    const accountId = makeUuid("44444444", idx + 1);
    const variant = idx % 5;
    if (variant === 0) {
      // email enabled + valid email; push default-on + active device
      return { accountId, emailPref: true, email: `fan-${idx}@example.test`, hasActiveDevice: true };
    }
    if (variant === 1) {
      // email enabled + missing email; push default-on + no active device
      return { accountId, emailPref: true, email: "   ", hasActiveDevice: false };
    }
    if (variant === 2) {
      // email default-off; push explicitly disabled
      return { accountId, pushPref: false, email: `fan-${idx}@example.test`, hasActiveDevice: true };
    }
    if (variant === 3) {
      // email explicitly disabled; push explicitly enabled + active device
      return { accountId, emailPref: false, pushPref: true, email: `fan-${idx}@example.test`, hasActiveDevice: true };
    }
    // email explicitly enabled + padded email; push explicitly disabled
    return { accountId, emailPref: true, pushPref: false, email: `  fan-${idx}@example.test  `, hasActiveDevice: true };
  });
}

describe("NotificationEventConsumerService bulk projection", () => {
  it("executes an identical, constant number of SQL statements (<= 11) for 5 followers and 100 followers", async () => {
    const small = runProjectWithFixtures(buildMixedFollowers(5));
    const smallResult = await small.execute();

    const large = runProjectWithFixtures(buildMixedFollowers(100));
    const largeResult = await large.execute();

    expect(smallResult).toEqual({ outcome: "processed", counts: { messages: 5, providerJobs: 4 } });
    expect(largeResult).toEqual({ outcome: "processed", counts: { messages: 100, providerJobs: 80 } });

    expect(small.statements.length).toBeLessThanOrEqual(11);
    expect(large.statements.length).toBeLessThanOrEqual(11);
    expect(large.statements.length).toBe(small.statements.length);
  });

  it("produces exact channel states, suppression reasons, provider jobs, pgmq batch payloads, and outbox payloads across mixed preferences", async () => {
    const followers = buildMixedFollowers(5);
    const run = runProjectWithFixtures(followers);
    const result = await run.execute();

    expect(result).toEqual({ outcome: "processed", counts: { messages: 5, providerJobs: 4 } });

    const channelInsert = run.statements.find((s) => s.sql.includes('insert into "notification"."message_channels"'));
    expect(channelInsert).toBeDefined();
    const channelRows: Array<{
      message_id: string;
      channel: string;
      state: string;
      suppression_reason: string | null;
    }> = [];
    const params = channelInsert?.parameters ?? [];
    for (let i = 0; i < params.length; i += 4) {
      channelRows.push({
        message_id: String(params[i]),
        channel: String(params[i + 1]),
        state: String(params[i + 2]),
        suppression_reason: params[i + 3] === null ? null : String(params[i + 3]),
      });
    }

    const expectedChannels = [
      // Follower 1: email ready, push ready
      { message_id: makeUuid("11111111", 1), channel: "station", state: "ready", suppression_reason: null },
      { message_id: makeUuid("11111111", 1), channel: "email", state: "ready", suppression_reason: null },
      { message_id: makeUuid("11111111", 1), channel: "push", state: "ready", suppression_reason: null },
      // Follower 2: email_unavailable, device_token_unavailable
      { message_id: makeUuid("11111111", 2), channel: "station", state: "ready", suppression_reason: null },
      { message_id: makeUuid("11111111", 2), channel: "email", state: "suppressed", suppression_reason: "email_unavailable" },
      { message_id: makeUuid("11111111", 2), channel: "push", state: "suppressed", suppression_reason: "device_token_unavailable" },
      // Follower 3: preference_disabled for both email (default-off) and push (explicitly disabled)
      { message_id: makeUuid("11111111", 3), channel: "station", state: "ready", suppression_reason: null },
      { message_id: makeUuid("11111111", 3), channel: "email", state: "suppressed", suppression_reason: "preference_disabled" },
      { message_id: makeUuid("11111111", 3), channel: "push", state: "suppressed", suppression_reason: "preference_disabled" },
      // Follower 4: email preference_disabled, push ready
      { message_id: makeUuid("11111111", 4), channel: "station", state: "ready", suppression_reason: null },
      { message_id: makeUuid("11111111", 4), channel: "email", state: "suppressed", suppression_reason: "preference_disabled" },
      { message_id: makeUuid("11111111", 4), channel: "push", state: "ready", suppression_reason: null },
      // Follower 5: email ready, push preference_disabled
      { message_id: makeUuid("11111111", 5), channel: "station", state: "ready", suppression_reason: null },
      { message_id: makeUuid("11111111", 5), channel: "email", state: "ready", suppression_reason: null },
      { message_id: makeUuid("11111111", 5), channel: "push", state: "suppressed", suppression_reason: "preference_disabled" },
    ];
    expect(channelRows).toEqual(expectedChannels);

    const jobInsert = run.statements.find((s) => s.sql.includes('insert into "notification"."provider_jobs"'));
    expect(jobInsert).toBeDefined();
    const jobParams = jobInsert?.parameters ?? [];
    const jobRows: Array<{ message_id: string; channel: string; correlation_id: string }> = [];
    for (let i = 0; i < jobParams.length; i += 3) {
      jobRows.push({
        message_id: String(jobParams[i]),
        channel: String(jobParams[i + 1]),
        correlation_id: String(jobParams[i + 2]),
      });
    }
    expect(jobRows).toEqual([
      { message_id: makeUuid("11111111", 1), channel: "email", correlation_id: makeUuid("bbbbbbbb", 1) },
      { message_id: makeUuid("11111111", 1), channel: "push", correlation_id: makeUuid("bbbbbbbb", 1) },
      { message_id: makeUuid("11111111", 4), channel: "push", correlation_id: makeUuid("bbbbbbbb", 1) },
      { message_id: makeUuid("11111111", 5), channel: "email", correlation_id: makeUuid("bbbbbbbb", 1) },
    ]);

    const pgmqBatch = run.statements.find((s) => s.sql.includes("pgmq.send_batch"));
    expect(pgmqBatch).toBeDefined();
    expect(pgmqBatch?.parameters[0]).toBe("notification_provider");
    expect(JSON.parse(String(pgmqBatch?.parameters[1]))).toEqual([
      { jobId: makeUuid("22222222", 1) },
      { jobId: makeUuid("22222222", 2) },
      { jobId: makeUuid("22222222", 3) },
      { jobId: makeUuid("22222222", 4) },
    ]);
    expect(pgmqBatch?.parameters[2]).toBe(0);

    const outboxInsert = run.statements.find((s) => s.sql.includes('insert into "integration"."outbox_events"'));
    expect(outboxInsert).toBeDefined();
    const outboxParams = outboxInsert?.parameters ?? [];
    const outboxPayloads: unknown[] = [];
    for (let i = 0; i < outboxParams.length; i += 11) {
      expect(outboxParams[i]).toBe("notification.message.created");
      expect(outboxParams[i + 2]).toBe("notification");
      expect(outboxParams[i + 3]).toBe("notification_message");
      outboxPayloads.push(outboxParams[i + 10]);
    }
    expect(outboxPayloads).toEqual([
      {
        messageId: makeUuid("11111111", 1),
        accountId: followers[0]!.accountId,
        category: "panda_news",
        emailQueued: true,
        pushQueued: true,
      },
      {
        messageId: makeUuid("11111111", 2),
        accountId: followers[1]!.accountId,
        category: "panda_news",
        emailQueued: false,
        pushQueued: false,
      },
      {
        messageId: makeUuid("11111111", 3),
        accountId: followers[2]!.accountId,
        category: "panda_news",
        emailQueued: false,
        pushQueued: false,
      },
      {
        messageId: makeUuid("11111111", 4),
        accountId: followers[3]!.accountId,
        category: "panda_news",
        emailQueued: false,
        pushQueued: true,
      },
      {
        messageId: makeUuid("11111111", 5),
        accountId: followers[4]!.accountId,
        category: "panda_news",
        emailQueued: true,
        pushQueued: false,
      },
    ]);
  });

  it("returns immediately when the audience is empty", async () => {
    const run = runProjectWithFixtures([]);
    await expect(run.execute()).resolves.toEqual({
      outcome: "processed",
      counts: { messages: 0, providerJobs: 0 },
    });
    expect(run.statements).toHaveLength(1);
    expect(run.statements[0]?.sql).toContain('from "engagement"."favorites"');
  });

  it("returns early on duplicate redelivery when bulk message insert creates zero new rows", async () => {
    const followers = buildMixedFollowers(5);
    const run = runProjectWithFixtures(followers, {
      alreadyInsertedAccountIds: new Set(followers.map((f) => f.accountId)),
    });
    await expect(run.execute()).resolves.toEqual({
      outcome: "processed",
      counts: { messages: 0, providerJobs: 0 },
    });
    expect(run.statements).toHaveLength(2);
    expect(run.statements[1]?.sql).toContain('insert into "notification"."messages"');
  });

  it("defaults knowledge_update push to disabled while honoring explicit saved push=true", async () => {
    const accDefault = makeUuid("55555555", 1);
    const accOptedIn = makeUuid("55555555", 2);
    const accOptedOut = makeUuid("55555555", 3);
    const run = runProjectWithFixtures(
      [
        { accountId: accDefault, hasActiveDevice: true },
        { accountId: accOptedIn, pushPref: true, hasActiveDevice: true },
        { accountId: accOptedOut, pushPref: false, hasActiveDevice: true },
      ],
      {
        event: {
          eventId: makeUuid("aaaaaaaa", 2),
          eventType: "updates.item.published",
          eventVersion: 1,
          sourceContext: "updates",
          aggregateType: "update_item",
          aggregateId: "upd-1",
          correlationId: makeUuid("bbbbbbbb", 2),
          occurredAt: new Date("2026-12-19T00:00:00.000Z"),
          payload: {
            changedPandaIds: [makeUuid("cccccccc", 1)],
            releaseId: "rel-1",
            releaseVersion: "2026.12.19.1",
            changedResourceCount: 2,
          },
        },
      },
    );

    const result = await run.execute();
    expect(result).toEqual({ outcome: "processed", counts: { messages: 3, providerJobs: 1 } });

    const channelInsert = run.statements.find((s) => s.sql.includes('insert into "notification"."message_channels"'));
    const params = channelInsert?.parameters ?? [];
    const pushRows: Array<{ message_id: string; state: string; reason: string | null }> = [];
    for (let i = 0; i < params.length; i += 4) {
      if (params[i + 1] === "push") {
        pushRows.push({
          message_id: String(params[i]),
          state: String(params[i + 2]),
          reason: params[i + 3] === null ? null : String(params[i + 3]),
        });
      }
    }
    expect(pushRows).toEqual([
      { message_id: makeUuid("11111111", 1), state: "suppressed", reason: "preference_disabled" },
      { message_id: makeUuid("11111111", 2), state: "ready", reason: null },
      { message_id: makeUuid("11111111", 3), state: "suppressed", reason: "preference_disabled" },
    ]);
  });

  it("projects single-panda and merged birthday digests per account from one batched event", async () => {
    const accOne = makeUuid("66666666", 1);
    const accTwo = makeUuid("66666666", 2);
    const accThree = makeUuid("66666666", 3);
    const p1 = makeUuid("cccccccc", 1);
    const p2 = makeUuid("cccccccc", 2);
    const p3 = makeUuid("cccccccc", 3);

    const run = runProjectWithFixtures(
      [
        { accountId: accOne, hasActiveDevice: true },
        { accountId: accTwo, hasActiveDevice: true },
        { accountId: accThree, hasActiveDevice: true },
      ],
      {
        favoritePairs: [
          { account_id: accOne, panda_id: p1 },
          { account_id: accTwo, panda_id: p1 },
          { account_id: accTwo, panda_id: p2 },
          { account_id: accThree, panda_id: p1 },
          { account_id: accThree, panda_id: p2 },
          { account_id: accThree, panda_id: p3 },
        ],
        event: {
          eventId: makeUuid("aaaaaaaa", 3),
          eventType: "notification.birthday.due",
          eventVersion: 1,
          sourceContext: "notification",
          aggregateType: "birthday_digest",
          aggregateId: "2026-07-04",
          correlationId: makeUuid("bbbbbbbb", 3),
          occurredAt: new Date("2026-07-04T00:00:00.000Z"),
          payload: {
            birthdayDate: "2026-07-04",
            leadDays: 0,
            pandas: [
              { pandaId: p1, pandaSlug: "he-hua", pandaName: "和花", birthdayDate: "2026-07-04", age: 6 },
              { pandaId: p2, pandaSlug: "meng-lan", pandaName: "萌兰", birthdayDate: "2026-07-04", age: 11 },
              { pandaId: p3, pandaSlug: "fu-bao", pandaName: "福宝", birthdayDate: "2026-07-04", age: 6 },
            ],
          },
        },
      },
    );

    const result = await run.execute();
    expect(result).toEqual({ outcome: "processed", counts: { messages: 3, providerJobs: 3 } });
    expect(run.statements.filter((s) => s.sql.includes('from "engagement"."favorites"'))).toHaveLength(1);

    const messageInsert = run.statements.find((s) => s.sql.includes('insert into "notification"."messages"'));
    const params = messageInsert?.parameters ?? [];
    const projected: Array<{ accountId: string; content: unknown }> = [];
    for (let i = 0; i < params.length; i += 5) {
      projected.push({ accountId: String(params[i + 1]), content: params[i + 3] });
    }
    expect(projected).toEqual([
      {
        accountId: accOne,
        content: {
          kind: "birthday_reminder",
          pandaId: p1,
          pandaSlug: "he-hua",
          pandaName: "和花",
          birthdayDate: "2026-07-04",
          age: 6,
          leadDays: 0,
        },
      },
      {
        accountId: accTwo,
        content: {
          kind: "birthday_reminder",
          birthdayDate: "2026-07-04",
          leadDays: 0,
          count: 2,
          pandas: [
            { pandaId: p1, pandaSlug: "he-hua", pandaName: "和花", age: 6 },
            { pandaId: p2, pandaSlug: "meng-lan", pandaName: "萌兰", age: 11 },
          ],
          summary: "和花、萌兰，共 2 只",
        },
      },
      {
        accountId: accThree,
        content: {
          kind: "birthday_reminder",
          birthdayDate: "2026-07-04",
          leadDays: 0,
          count: 3,
          pandas: [
            { pandaId: p1, pandaSlug: "he-hua", pandaName: "和花", age: 6 },
            { pandaId: p2, pandaSlug: "meng-lan", pandaName: "萌兰", age: 11 },
            { pandaId: p3, pandaSlug: "fu-bao", pandaName: "福宝", age: 6 },
          ],
          summary: "和花、萌兰等 3 只关注熊猫",
        },
      },
    ]);
  });

  it("keeps backward compatibility for in-flight single-panda notification.birthday.due events", async () => {
    const accOne = makeUuid("77777777", 1);
    const p1 = makeUuid("cccccccc", 9);
    const run = runProjectWithFixtures([{ accountId: accOne, hasActiveDevice: true }], {
      event: {
        eventId: makeUuid("aaaaaaaa", 4),
        eventType: "notification.birthday.due",
        eventVersion: 1,
        sourceContext: "notification",
        aggregateType: "panda",
        aggregateId: p1,
        correlationId: makeUuid("bbbbbbbb", 4),
        occurredAt: new Date("2026-07-03T00:00:00.000Z"),
        payload: {
          pandaId: p1,
          pandaSlug: "he-hua",
          pandaName: "和花",
          birthdayDate: "2026-07-04",
          age: 6,
          leadDays: 1,
        },
      },
    });

    const result = await run.execute();
    expect(result).toEqual({ outcome: "processed", counts: { messages: 1, providerJobs: 1 } });

    const messageInsert = run.statements.find((s) => s.sql.includes('insert into "notification"."messages"'));
    expect(messageInsert?.parameters[3]).toEqual({
      kind: "birthday_reminder",
      pandaId: p1,
      pandaSlug: "he-hua",
      pandaName: "和花",
      birthdayDate: "2026-07-04",
      age: 6,
      leadDays: 1,
    });
  });
});
