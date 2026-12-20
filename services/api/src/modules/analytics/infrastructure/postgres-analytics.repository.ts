import type { DatabaseService, DatabaseTransaction } from "../../../platform/database/database.service.js";
import type { AnalyticsPrivacyExport, AnalyticsPrivacyPort } from "../application/analytics-privacy.port.js";
import type {
  AnalyticsPruneResult,
  AnalyticsRecord,
  AnalyticsRepository,
} from "../application/analytics.application.js";

const TABLE = "engagement.analytics_events";

export class PostgresAnalyticsRepository implements AnalyticsRepository {
  public constructor(private readonly database: DatabaseService) {}

  public record(input: AnalyticsRecord): Promise<void> {
    return this.database.transaction(async (transaction) => {
      await transaction
        .insertInto(TABLE)
        .values(
          input.events.map((event) => ({
            event_id: event.id,
            install_id: input.installId,
            account_id: input.accountId,
            name: event.name,
            properties: event.properties,
            platform: input.platform,
            app_version: input.appVersion,
            occurred_at: event.occurredAt,
          })),
        )
        .onConflict((conflict) => conflict.column("event_id").doNothing())
        .execute();
      if (input.accountId !== null) {
        await transaction
          .updateTable(TABLE)
          .set({ account_id: input.accountId })
          .where("install_id", "=", input.installId)
          .where("account_id", "is", null)
          .execute();
      }
    });
  }

  public async pruneExpiredUnauthenticatedEvents(cutoff: Date, batchSize: number): Promise<AnalyticsPruneResult> {
    // Repeat account_id/received_at on the outer DELETE so a row claimed by a concurrent
    // sign-in between snapshot and EvalPlanQual recheck is never removed.
    const result = await this.database.db
      .deleteFrom(TABLE)
      .where("account_id", "is", null)
      .where("received_at", "<", cutoff)
      .where("event_id", "in", (eb) =>
        eb
          .selectFrom(TABLE)
          .select("event_id")
          .where("account_id", "is", null)
          .where("received_at", "<", cutoff)
          .orderBy("received_at")
          .limit(batchSize),
      )
      .executeTakeFirst();
    return { deleted: Number(result.numDeletedRows ?? 0n) };
  }
}

export class PostgresAnalyticsPrivacyQuery implements AnalyticsPrivacyPort {
  public async exportPrivacySubject(
    transaction: DatabaseTransaction,
    accountId: string,
  ): Promise<AnalyticsPrivacyExport[]> {
    const rows = await transaction
      .selectFrom(TABLE)
      .select(["name", "properties", "platform", "app_version", "occurred_at"])
      .where("account_id", "=", accountId)
      .orderBy("occurred_at")
      .execute();
    return rows.map((row) => ({
      name: row.name,
      properties: row.properties,
      platform: row.platform,
      appVersion: row.app_version,
      occurredAt: row.occurred_at.toISOString(),
    }));
  }

  // Events an install sent before it signed in are linked to the account, so erasing by
  // install also removes any sent while signed out again on the same device.
  public async erasePrivacySubject(transaction: DatabaseTransaction, accountId: string): Promise<void> {
    await transaction
      .deleteFrom(TABLE)
      .where((eb) =>
        eb.or([
          eb("account_id", "=", accountId),
          eb(
            "install_id",
            "in",
            eb.selectFrom(TABLE).select("install_id").where("account_id", "=", accountId),
          ),
        ]),
      )
      .execute();
  }
}
