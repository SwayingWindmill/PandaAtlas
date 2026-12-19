import {
  CompiledQuery,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  sql,
  type DatabaseConnection,
  type Driver,
} from "kysely";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresEngagementNotificationQuery } from "../../src/modules/engagement/infrastructure/postgres-engagement-notification.query.js";
import { PostgresIdentityRepository } from "../../src/modules/identity/infrastructure/postgres-identity.repository.js";
import { defaultChannelEnabled } from "../../src/modules/notification/application/notification.application.js";
import { NotificationEventConsumerService } from "../../src/modules/notification/infrastructure/notification-event-consumer.service.js";
import type { JsonObject } from "../../src/platform/database/database.notification.generated.js";
import type { DatabaseService, DatabaseTransaction } from "../../src/platform/database/database.service.js";
import type { Database } from "../../src/platform/database/database.types.js";
import type {
  IntegrationEventConsumer,
  IntegrationEventConsumerDefinition,
} from "../../src/platform/integration/integration-event-consumer.js";
import type { IntegrationEvent } from "../../src/platform/integration/integration-event.types.js";
import { IntegrationOutboxService } from "../../src/platform/integration/integration-outbox.service.js";
import { PgmqService } from "../../src/platform/integration/pgmq.service.js";

const DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const FOLLOWER_COUNT = 500;

class RollbackSentinel extends Error {}

function createCountingSinglePoolDb(connectionString: string) {
  const pool = new Pool({ connectionString, max: 1 });
  let queryCount = 0;

  const driver: Driver = {
    init: () => Promise.resolve(),
    acquireConnection: async (): Promise<DatabaseConnection> => {
      const client = await pool.connect();
      const connection: DatabaseConnection & { _release: () => void } = {
        executeQuery: async <R>(compiled: { sql: string; parameters: readonly unknown[] }) => {
          queryCount += 1;
          const result = await client.query(compiled.sql, [...compiled.parameters]);
          return { rows: result.rows as R[] };
        },
        streamQuery: () => {
          throw new Error("streamQuery is not used");
        },
        _release: () => {
          client.release();
        },
      };
      return connection;
    },
    beginTransaction: async (connection) => {
      await connection.executeQuery(CompiledQuery.raw("begin"));
    },
    commitTransaction: async (connection) => {
      await connection.executeQuery(CompiledQuery.raw("commit"));
    },
    rollbackTransaction: async (connection) => {
      await connection.executeQuery(CompiledQuery.raw("rollback"));
    },
    releaseConnection: (connection) => {
      (connection as DatabaseConnection & { _release?: () => void })._release?.();
      return Promise.resolve();
    },
    destroy: () => pool.end(),
  };

  const db = new Kysely<Database>({
    dialect: {
      createAdapter: () => new PostgresAdapter(),
      createDriver: () => driver,
      createIntrospector: (kysely) => new PostgresIntrospector(kysely),
      createQueryCompiler: () => new PostgresQueryCompiler(),
    },
  });

  return {
    db,
    getQueryCount: () => queryCount,
    resetQueryCount: () => {
      queryCount = 0;
    },
  };
}

async function runSequentialBaselineProject(
  transaction: DatabaseTransaction,
  event: IntegrationEvent,
  pandaId: string,
  audience: PostgresEngagementNotificationQuery,
  contacts: PostgresIdentityRepository,
  pgmq: PgmqService,
  outbox: IntegrationOutboxService,
): Promise<{ messages: number; providerJobs: number }> {
  const accountIds = await audience.listAccountsFavoritingPandas(transaction, [pandaId]);
  const content: JsonObject = {
    kind: "panda_news",
    newsItemId: event.aggregateId,
    pandaId,
    title: "Benchmark sequential baseline",
  };
  let messages = 0;
  let providerJobs = 0;

  for (const accountId of accountIds) {
    const inserted = await transaction
      .insertInto("notification.messages")
      .values({
        source_event_id: event.eventId,
        account_id: accountId,
        category: "panda_news",
        content,
        correlation_id: event.correlationId,
      })
      .onConflict((conflict) => conflict.columns(["source_event_id", "account_id"]).doNothing())
      .returning("message_id")
      .executeTakeFirst();
    if (inserted === undefined) continue;
    messages += 1;

    await transaction
      .insertInto("notification.message_channels")
      .values({ message_id: inserted.message_id, channel: "station", state: "ready" })
      .execute();

    const emailPref = await transaction
      .selectFrom("notification.channel_preferences")
      .select("enabled")
      .where("account_id", "=", accountId)
      .where("category", "=", "panda_news")
      .where("channel", "=", "email")
      .executeTakeFirst();
    const emailEnabled = emailPref?.enabled ?? defaultChannelEnabled("email", "panda_news");
    const emailQueued =
      emailEnabled && (await contacts.getDeliverableEmail(transaction, accountId)) !== undefined;
    if (emailQueued) {
      await transaction
        .insertInto("notification.message_channels")
        .values({ message_id: inserted.message_id, channel: "email", state: "ready" })
        .execute();
      const job = await transaction
        .insertInto("notification.provider_jobs")
        .values({ message_id: inserted.message_id, channel: "email", correlation_id: event.correlationId })
        .returning("job_id")
        .executeTakeFirstOrThrow();
      await pgmq.sendMessage(transaction, "notification_provider", { jobId: job.job_id });
      providerJobs += 1;
    } else {
      await transaction
        .insertInto("notification.message_channels")
        .values({
          message_id: inserted.message_id,
          channel: "email",
          state: "suppressed",
          suppression_reason: emailEnabled ? "email_unavailable" : "preference_disabled",
        })
        .execute();
    }

    const pushPref = await transaction
      .selectFrom("notification.channel_preferences")
      .select("enabled")
      .where("account_id", "=", accountId)
      .where("category", "=", "panda_news")
      .where("channel", "=", "push")
      .executeTakeFirst();
    const pushEnabled = pushPref?.enabled ?? defaultChannelEnabled("push", "panda_news");
    const hasDevice =
      pushEnabled &&
      (await transaction
        .selectFrom("notification.device_tokens")
        .select("device_token_id")
        .where("account_id", "=", accountId)
        .where("active", "=", true)
        .limit(1)
        .executeTakeFirst()) !== undefined;
    if (hasDevice) {
      await transaction
        .insertInto("notification.message_channels")
        .values({ message_id: inserted.message_id, channel: "push", state: "ready" })
        .execute();
      const job = await transaction
        .insertInto("notification.provider_jobs")
        .values({ message_id: inserted.message_id, channel: "push", correlation_id: event.correlationId })
        .returning("job_id")
        .executeTakeFirstOrThrow();
      await pgmq.sendMessage(transaction, "notification_provider", { jobId: job.job_id });
      providerJobs += 1;
    } else {
      await transaction
        .insertInto("notification.message_channels")
        .values({
          message_id: inserted.message_id,
          channel: "push",
          state: "suppressed",
          suppression_reason: pushEnabled ? "device_token_unavailable" : "preference_disabled",
        })
        .execute();
    }

    await outbox.append(transaction, {
      eventType: "notification.message.created",
      sourceContext: "notification",
      aggregateType: "notification_message",
      aggregateId: inserted.message_id,
      idempotencyKey: `message:${inserted.message_id}`,
      correlationId: event.correlationId,
      causationId: event.eventId,
      occurredAt: new Date(),
      payload: {
        messageId: inserted.message_id,
        accountId,
        category: "panda_news",
        emailQueued,
        pushQueued: hasDevice,
      },
    });
  }

  return { messages, providerJobs };
}

describe("Notification projection benchmark over max = 1 pool", () => {
  const client = createCountingSinglePoolDb(DATABASE_URL);

  beforeAll(async () => {
    await sql`select 1`.execute(client.db);
  });

  afterAll(async () => {
    await client.db.destroy();
  });

  it("projects 500 followers with constant SQL statements (<= 11) and >= 80% lower latency than sequential baseline", async () => {
    const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
    const pandaId = randomUUID();
    const accountIds = Array.from({ length: FOLLOWER_COUNT }, () => randomUUID());

    const audience = new PostgresEngagementNotificationQuery();
    const contacts = new PostgresIdentityRepository({ db: client.db } as unknown as DatabaseService);
    const pgmq = new PgmqService();
    const outbox = new IntegrationOutboxService();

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
    const bulkService = new NotificationEventConsumerService(fakeConsumer, outbox, pgmq, audience, contacts);
    await bulkService.processBatch(1);

    try {
      await client.db.transaction().execute(async (trx) => {
        await trx
          .insertInto("panda.pandas")
          .values({
            panda_id: pandaId,
          })
          .execute();

        const authUserValues = sql.join(
          accountIds.map(
            (id) => sql`(${id}::uuid, 'authenticated', 'authenticated', now(), now())`,
          ),
        );
        await sql`
          insert into auth.users (id, aud, role, created_at, updated_at)
          values ${authUserValues}
        `.execute(trx);

        await trx
          .insertInto("identity.accounts")
          .values(
            accountIds.map((id, idx) => ({
              account_id: id,
              email: idx % 5 === 1 ? null : `bench-${suffix}-${idx}@example.test`,
            })),
          )
          .execute();

        await trx
          .insertInto("engagement.favorites")
          .values(accountIds.map((id) => ({ account_id: id, panda_id: pandaId })))
          .execute();

        const preferenceRows: Array<{
          account_id: string;
          category: string;
          channel: string;
          enabled: boolean;
        }> = [];
        const deviceRows: Array<{
          account_id: string;
          expo_push_token: string;
          platform: string;
          active: boolean;
        }> = [];

        for (let idx = 0; idx < accountIds.length; idx += 1) {
          const accountId = accountIds[idx]!;
          const variant = idx % 5;
          if (variant === 0 || variant === 1 || variant === 4) {
            preferenceRows.push({ account_id: accountId, category: "panda_news", channel: "email", enabled: true });
          }
          if (variant === 2 || variant === 4) {
            preferenceRows.push({ account_id: accountId, category: "panda_news", channel: "push", enabled: false });
          }
          if (variant === 0 || variant === 3) {
            deviceRows.push({
              account_id: accountId,
              expo_push_token: `ExponentPushToken[bench-${suffix}-${idx}]`,
              platform: "ios",
              active: true,
            });
          }
        }

        await trx.insertInto("notification.channel_preferences").values(preferenceRows).execute();
        await trx.insertInto("notification.device_tokens").values(deviceRows).execute();

        const baselineCorrelationId = randomUUID();
        const baselineEventId = await outbox.append(trx, {
          eventType: "news.panda_item.published",
          sourceContext: "news",
          aggregateType: "news_item",
          aggregateId: `bench-news-baseline-${suffix}`,
          idempotencyKey: `bench-news-baseline:${suffix}`,
          correlationId: baselineCorrelationId,
          occurredAt: new Date(),
          payload: { pandaId, title: "Benchmark sequential baseline" },
        });
        const bulkCorrelationId = randomUUID();
        const bulkEventId = await outbox.append(trx, {
          eventType: "news.panda_item.published",
          sourceContext: "news",
          aggregateType: "news_item",
          aggregateId: `bench-news-bulk-${suffix}`,
          idempotencyKey: `bench-news-bulk:${suffix}`,
          correlationId: bulkCorrelationId,
          occurredAt: new Date(),
          payload: { pandaId, title: "Benchmark bulk projection" },
        });

        const baselineEvent: IntegrationEvent = {
          eventId: baselineEventId,
          eventType: "news.panda_item.published",
          eventVersion: 1,
          sourceContext: "news",
          aggregateType: "news_item",
          aggregateId: `bench-news-baseline-${suffix}`,
          correlationId: baselineCorrelationId,
          occurredAt: new Date(),
          payload: { pandaId, title: "Benchmark sequential baseline" },
        };
        const bulkEvent: IntegrationEvent = {
          eventId: bulkEventId,
          eventType: "news.panda_item.published",
          eventVersion: 1,
          sourceContext: "news",
          aggregateType: "news_item",
          aggregateId: `bench-news-bulk-${suffix}`,
          correlationId: bulkCorrelationId,
          occurredAt: new Date(),
          payload: { pandaId, title: "Benchmark bulk projection" },
        };

        client.resetQueryCount();
        const baselineStart = performance.now();
        const baselineCounts = await runSequentialBaselineProject(
          trx,
          baselineEvent,
          pandaId,
          audience,
          contacts,
          pgmq,
          outbox,
        );
        const baselineMs = performance.now() - baselineStart;
        const baselineQueries = client.getQueryCount();

        client.resetQueryCount();
        const bulkStart = performance.now();
        const bulkResult = await capturedDefinition!.handle(trx, bulkEvent);
        const bulkMs = performance.now() - bulkStart;
        const bulkQueries = client.getQueryCount();

        const reductionPct = ((baselineMs - bulkMs) / baselineMs) * 100;
        console.log(
          `[benchmark:notification-projection] followers=${FOLLOWER_COUNT} baselineQueries=${baselineQueries} baselineMs=${baselineMs.toFixed(1)} bulkQueries=${bulkQueries} bulkMs=${bulkMs.toFixed(1)} latencyReduction=${reductionPct.toFixed(1)}%`,
        );

        expect(bulkResult).toEqual({
          outcome: "processed",
          counts: baselineCounts,
        });
        expect(baselineCounts).toEqual({ messages: FOLLOWER_COUNT, providerJobs: 400 });
        expect(baselineQueries).toBeGreaterThan(3_000);
        expect(bulkQueries).toBeLessThanOrEqual(11);
        expect(bulkMs).toBeLessThanOrEqual(baselineMs * 0.2);

        throw new RollbackSentinel();
      });
    } catch (error) {
      if (!(error instanceof RollbackSentinel)) throw error;
    }
  });
});
