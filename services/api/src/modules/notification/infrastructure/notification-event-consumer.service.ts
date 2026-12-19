import type { JsonObject } from "../../../platform/database/database.notification.generated.js";
import type { DatabaseTransaction } from "../../../platform/database/database.service.js";
import { chunkByLimit, insertInChunks, MAX_BIND_PARAMETERS } from "../../../platform/database/sql-batch.js";
import type {
  IntegrationEventBatchResult,
  IntegrationEventConsumer,
  IntegrationEventConsumerDefinition,
  IntegrationEventHandled,
} from "../../../platform/integration/integration-event-consumer.js";
import type { IntegrationEvent } from "../../../platform/integration/integration-event.types.js";
import type {
  IntegrationEventInput,
  IntegrationOutboxService,
} from "../../../platform/integration/integration-outbox.service.js";
import type { PgmqService } from "../../../platform/integration/pgmq.service.js";
import type { EngagementNotificationAudiencePort } from "../../engagement/application/engagement-notification.port.js";
import type { IdentityNotificationContactPort } from "../../identity/application/identity-notification.port.js";
import {
  defaultChannelEnabled,
  type NotificationCategory,
} from "../application/notification.application.js";

interface BirthdayDigestEntry {
  pandaId: string;
  pandaSlug?: string;
  pandaName?: string;
  birthdayDate?: string;
  age?: number;
}

interface NotificationProjection {
  category: NotificationCategory;
  messages: Array<{ accountId: string; content: Record<string, unknown> }>;
}

function stringArray(value: unknown, fallback?: unknown): string[] {
  if (Array.isArray(value)) {
    const items = value.filter((item): item is string => typeof item === "string" && item.trim() !== "");
    if (items.length > 0) return items;
  }
  return typeof fallback === "string" && fallback.trim() !== "" ? [fallback] : [];
}

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function formatBirthdayDigestSummary(entries: readonly BirthdayDigestEntry[]): string {
  const preview = entries
    .slice(0, 2)
    .map((entry) => entry.pandaName ?? "关注的熊猫")
    .join("、");
  return entries.length > 2 ? `${preview}等 ${entries.length} 只关注熊猫` : `${preview}，共 ${entries.length} 只`;
}

function parseBirthdayEntries(rawPandas: unknown): BirthdayDigestEntry[] {
  if (!Array.isArray(rawPandas)) return [];
  const byPandaId = new Map<string, BirthdayDigestEntry>();
  for (const raw of rawPandas) {
    if (typeof raw !== "object" || raw === null) continue;
    const item = raw as Record<string, unknown>;
    const pandaId = optionalText(item.pandaId);
    if (pandaId === undefined || byPandaId.has(pandaId)) continue;
    const pandaSlug = optionalText(item.pandaSlug);
    const pandaName = optionalText(item.pandaName);
    const birthdayDate = optionalText(item.birthdayDate);
    const age = typeof item.age === "number" ? item.age : undefined;
    byPandaId.set(pandaId, {
      pandaId,
      ...(pandaSlug === undefined ? {} : { pandaSlug }),
      ...(pandaName === undefined ? {} : { pandaName }),
      ...(birthdayDate === undefined ? {} : { birthdayDate }),
      ...(age === undefined ? {} : { age }),
    });
  }
  return [...byPandaId.values()];
}

function buildBirthdayContent(entries: readonly BirthdayDigestEntry[], fallbackDate?: string): Record<string, unknown> {
  const birthdayDate = fallbackDate ?? entries[0]?.birthdayDate;
  if (entries.length === 1) {
    const entry = entries[0]!;
    return {
      kind: "birthday_reminder",
      pandaId: entry.pandaId,
      ...(entry.pandaSlug === undefined ? {} : { pandaSlug: entry.pandaSlug }),
      ...(entry.pandaName === undefined ? {} : { pandaName: entry.pandaName }),
      ...(birthdayDate === undefined ? {} : { birthdayDate }),
      ...(entry.age === undefined ? {} : { age: entry.age }),
      leadDays: 0,
    };
  }
  return {
    kind: "birthday_reminder",
    ...(birthdayDate === undefined ? {} : { birthdayDate }),
    leadDays: 0,
    count: entries.length,
    pandas: entries.map((entry) => ({
      pandaId: entry.pandaId,
      ...(entry.pandaSlug === undefined ? {} : { pandaSlug: entry.pandaSlug }),
      ...(entry.pandaName === undefined ? {} : { pandaName: entry.pandaName }),
      ...(entry.age === undefined ? {} : { age: entry.age }),
    })),
    summary: formatBirthdayDigestSummary(entries),
  };
}

function uniformProjection(
  category: NotificationCategory,
  accountIds: readonly string[],
  content: Record<string, unknown>,
): NotificationProjection {
  return {
    category,
    messages: [...new Set(accountIds)].map((accountId) => ({ accountId, content })),
  };
}

export class NotificationEventConsumerService {
  private readonly definition: IntegrationEventConsumerDefinition = {
    consumerKey: "notification.projector",
    queue: "integration_notification",
    handle: (transaction, event) => this.project(transaction, event),
  };

  public constructor(
    private readonly consumer: IntegrationEventConsumer,
    private readonly outbox: IntegrationOutboxService,
    private readonly pgmq: PgmqService,
    private readonly audience: EngagementNotificationAudiencePort,
    private readonly contacts: IdentityNotificationContactPort,
  ) {}

  public processBatch(limit = 25): Promise<IntegrationEventBatchResult> {
    return this.consumer.processBatch(this.definition, limit);
  }

  private async project(transaction: DatabaseTransaction, event: IntegrationEvent): Promise<IntegrationEventHandled> {
    const projection = await this.projectEvent(transaction, event.eventType, event.aggregateType, event.aggregateId, event.payload);
    if (projection === undefined) return { outcome: "ignored" };
    if (projection.messages.length === 0) {
      return { outcome: "processed", counts: { messages: 0, providerJobs: 0 } };
    }

    const messageRows = projection.messages.map((message) => ({
      source_event_id: event.eventId,
      account_id: message.accountId,
      category: projection.category,
      content: message.content as JsonObject,
      correlation_id: event.correlationId,
    }));

    const insertedMessages: Array<{ message_id: string; account_id: string }> = [];
    await insertInChunks(messageRows, async (chunk) => {
      const rows = await transaction
        .insertInto("notification.messages")
        .values(chunk)
        .onConflict((conflict) => conflict.columns(["source_event_id", "account_id"]).doNothing())
        .returning(["message_id", "account_id"])
        .execute();
      for (const row of rows) {
        insertedMessages.push(row);
      }
    });

    if (insertedMessages.length === 0) {
      return { outcome: "processed", counts: { messages: 0, providerJobs: 0 } };
    }

    const insertedAccountIds = insertedMessages.map((row) => row.account_id);
    const preferenceMap = new Map<string, boolean>();
    for (const chunk of chunkByLimit(insertedAccountIds, MAX_BIND_PARAMETERS - 3)) {
      const preferenceRows = await transaction
        .selectFrom("notification.channel_preferences")
        .select(["account_id", "channel", "enabled"])
        .where("account_id", "in", chunk)
        .where("category", "=", projection.category)
        .where("channel", "in", ["email", "push"])
        .execute();
      for (const row of preferenceRows) {
        preferenceMap.set(`${row.account_id}:${row.channel}`, row.enabled);
      }
    }

    const emailEnabledByAccount = new Map<string, boolean>();
    const pushEnabledByAccount = new Map<string, boolean>();
    const emailEnabledAccountIds: string[] = [];
    const pushEnabledAccountIds: string[] = [];
    const defaultEmailEnabled = defaultChannelEnabled("email", projection.category);
    const defaultPushEnabled = defaultChannelEnabled("push", projection.category);

    for (const { account_id: accountId } of insertedMessages) {
      const emailEnabled = preferenceMap.get(`${accountId}:email`) ?? defaultEmailEnabled;
      const pushEnabled = preferenceMap.get(`${accountId}:push`) ?? defaultPushEnabled;
      emailEnabledByAccount.set(accountId, emailEnabled);
      pushEnabledByAccount.set(accountId, pushEnabled);
      if (emailEnabled) emailEnabledAccountIds.push(accountId);
      if (pushEnabled) pushEnabledAccountIds.push(accountId);
    }

    const deliverableEmails =
      emailEnabledAccountIds.length > 0
        ? await this.contacts.listDeliverableEmails(transaction, emailEnabledAccountIds)
        : new Map<string, string>();

    const accountsWithActiveDevice = new Set<string>();
    if (pushEnabledAccountIds.length > 0) {
      for (const chunk of chunkByLimit(pushEnabledAccountIds, MAX_BIND_PARAMETERS - 1)) {
        const deviceRows = await transaction
          .selectFrom("notification.device_tokens")
          .select("account_id")
          .distinct()
          .where("account_id", "in", chunk)
          .where("active", "=", true)
          .execute();
        for (const row of deviceRows) {
          accountsWithActiveDevice.add(row.account_id);
        }
      }
    }

    const channelRows: Array<{
      message_id: string;
      channel: string;
      state: string;
      suppression_reason: string | null;
    }> = [];
    const providerJobRows: Array<{
      message_id: string;
      channel: string;
      correlation_id: string;
    }> = [];
    const outboxEvents: IntegrationEventInput[] = [];
    const occurredAt = new Date();

    for (const { message_id: messageId, account_id: accountId } of insertedMessages) {
      const emailEnabled = emailEnabledByAccount.get(accountId) ?? defaultEmailEnabled;
      const pushEnabled = pushEnabledByAccount.get(accountId) ?? defaultPushEnabled;
      const emailQueued = emailEnabled && deliverableEmails.has(accountId);
      const pushQueued = pushEnabled && accountsWithActiveDevice.has(accountId);

      channelRows.push({
        message_id: messageId,
        channel: "station",
        state: "ready",
        suppression_reason: null,
      });

      if (emailQueued) {
        channelRows.push({
          message_id: messageId,
          channel: "email",
          state: "ready",
          suppression_reason: null,
        });
        providerJobRows.push({
          message_id: messageId,
          channel: "email",
          correlation_id: event.correlationId,
        });
      } else {
        channelRows.push({
          message_id: messageId,
          channel: "email",
          state: "suppressed",
          suppression_reason: emailEnabled ? "email_unavailable" : "preference_disabled",
        });
      }

      if (pushQueued) {
        channelRows.push({
          message_id: messageId,
          channel: "push",
          state: "ready",
          suppression_reason: null,
        });
        providerJobRows.push({
          message_id: messageId,
          channel: "push",
          correlation_id: event.correlationId,
        });
      } else {
        channelRows.push({
          message_id: messageId,
          channel: "push",
          state: "suppressed",
          suppression_reason: pushEnabled ? "device_token_unavailable" : "preference_disabled",
        });
      }

      outboxEvents.push({
        eventType: "notification.message.created",
        sourceContext: "notification",
        aggregateType: "notification_message",
        aggregateId: messageId,
        idempotencyKey: `message:${messageId}`,
        correlationId: event.correlationId,
        causationId: event.eventId,
        occurredAt,
        payload: {
          messageId,
          accountId,
          category: projection.category,
          emailQueued,
          pushQueued,
        },
      });
    }

    await insertInChunks(channelRows, (chunk) =>
      transaction.insertInto("notification.message_channels").values(chunk).execute(),
    );

    const insertedJobIds: string[] = [];
    if (providerJobRows.length > 0) {
      await insertInChunks(providerJobRows, async (chunk) => {
        const rows = await transaction
          .insertInto("notification.provider_jobs")
          .values(chunk)
          .returning("job_id")
          .execute();
        for (const row of rows) {
          insertedJobIds.push(row.job_id);
        }
      });
      await this.pgmq.sendBatch(
        transaction,
        "notification_provider",
        insertedJobIds.map((jobId) => ({ jobId })),
      );
    }

    await this.outbox.appendBatch(transaction, outboxEvents);

    return {
      outcome: "processed",
      counts: { messages: insertedMessages.length, providerJobs: insertedJobIds.length },
    };
  }

  private async projectEvent(
    transaction: DatabaseTransaction,
    eventType: string,
    aggregateType: string,
    aggregateId: string,
    payload: Record<string, unknown>,
  ): Promise<NotificationProjection | undefined> {
    if (eventType === "updates.item.published") {
      const changedPandaIds = Array.isArray(payload.changedPandaIds)
        ? payload.changedPandaIds.filter((value): value is string => typeof value === "string")
        : [];
      return uniformProjection(
        "knowledge_update",
        await this.audience.listAccountsFavoritingPandas(transaction, changedPandaIds),
        {
          kind: "knowledge_update",
          updateId: aggregateId,
          releaseId: payload.releaseId,
          releaseVersion: payload.releaseVersion,
          changedResourceCount: payload.changedResourceCount,
        },
      );
    }

    if (
      (eventType === "publication.resource.taken_down" || eventType === "publication.resource.restored") &&
      aggregateType === "panda"
    ) {
      return uniformProjection(
        "correction",
        await this.audience.listAccountsFavoritingPandas(transaction, [aggregateId]),
        {
          kind: "publication_control",
          action: eventType === "publication.resource.taken_down" ? "taken_down" : "restored",
          resourceKind: aggregateType,
          resourceId: aggregateId,
        },
      );
    }

    if (eventType === "notification.birthday.due") {
      if (Array.isArray(payload.pandas)) {
        const entries = parseBirthdayEntries(payload.pandas);
        if (entries.length === 0) return { category: "birthday_reminder", messages: [] };
        const entryByPandaId = new Map(entries.map((entry) => [entry.pandaId, entry]));
        const pairs = await this.audience.listFavoritePairsByPandas(
          transaction,
          entries.map((entry) => entry.pandaId),
        );
        const byAccount = new Map<string, Map<string, BirthdayDigestEntry>>();
        for (const pair of pairs) {
          const entry = entryByPandaId.get(pair.pandaId);
          if (entry === undefined) continue;
          let accountEntries = byAccount.get(pair.accountId);
          if (accountEntries === undefined) {
            accountEntries = new Map<string, BirthdayDigestEntry>();
            byAccount.set(pair.accountId, accountEntries);
          }
          accountEntries.set(pair.pandaId, entry);
        }
        const birthdayDate = optionalText(payload.birthdayDate);
        return {
          category: "birthday_reminder",
          messages: [...byAccount.entries()].map(([accountId, accountEntries]) => ({
            accountId,
            content: buildBirthdayContent([...accountEntries.values()], birthdayDate),
          })),
        };
      }

      const pandaId = optionalText(payload.pandaId) ?? aggregateId;
      return uniformProjection(
        "birthday_reminder",
        await this.audience.listAccountsFavoritingPandas(transaction, [pandaId]),
        {
          kind: "birthday_reminder",
          pandaId,
          ...(optionalText(payload.pandaSlug) ? { pandaSlug: payload.pandaSlug } : {}),
          ...(optionalText(payload.pandaName) ? { pandaName: payload.pandaName } : {}),
          ...(optionalText(payload.birthdayDate) ? { birthdayDate: payload.birthdayDate } : {}),
          ...(typeof payload.age === "number" ? { age: payload.age } : {}),
          ...(typeof payload.leadDays === "number" ? { leadDays: payload.leadDays } : {}),
        },
      );
    }

    if (eventType === "news.panda_item.published") {
      const pandaIds = stringArray(payload.pandaIds, payload.pandaId);
      const [firstPandaId] = pandaIds;
      if (firstPandaId === undefined) return undefined;
      const pandaId = optionalText(payload.pandaId) ?? firstPandaId;
      return uniformProjection(
        "panda_news",
        await this.audience.listAccountsFavoritingPandas(transaction, pandaIds),
        {
          kind: "panda_news",
          newsItemId: aggregateId,
          pandaId,
          ...(optionalText(payload.pandaSlug) ? { pandaSlug: payload.pandaSlug } : {}),
          ...(optionalText(payload.pandaName) ? { pandaName: payload.pandaName } : {}),
          ...(optionalText(payload.title) ? { title: payload.title } : {}),
          ...(optionalText(payload.summary) ? { summary: payload.summary } : {}),
          ...(optionalText(payload.sourceUrl) ? { sourceUrl: payload.sourceUrl } : {}),
        },
      );
    }

    if (eventType === "news.venue_item.published") {
      const institutionIds = stringArray(payload.institutionIds, payload.institutionId);
      const [firstInstitutionId] = institutionIds;
      if (firstInstitutionId === undefined) return undefined;
      const institutionId = optionalText(payload.institutionId) ?? firstInstitutionId;
      return uniformProjection(
        "venue_news",
        await this.audience.listAccountsFollowingInstitutions(transaction, institutionIds),
        {
          kind: "venue_news",
          newsItemId: aggregateId,
          institutionId,
          ...(optionalText(payload.institutionSlug) ? { institutionSlug: payload.institutionSlug } : {}),
          ...(optionalText(payload.institutionName) ? { institutionName: payload.institutionName } : {}),
          ...(optionalText(payload.title) ? { title: payload.title } : {}),
          ...(optionalText(payload.summary) ? { summary: payload.summary } : {}),
          ...(optionalText(payload.sourceUrl) ? { sourceUrl: payload.sourceUrl } : {}),
        },
      );
    }

    return undefined;
  }
}
