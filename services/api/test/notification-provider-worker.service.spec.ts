import { describe, expect, it } from "vitest";
import {
  NotificationProviderError,
  type NotificationEmailInput,
  type NotificationEmailResult,
  type NotificationProviderPort,
  type NotificationPushInput,
  type NotificationPushProviderPort,
  type NotificationPushResult,
} from "../src/modules/notification/application/notification-provider.port.js";
import {
  cstDayBounds,
  DAILY_PUSH_CAP_REASON,
  NotificationProviderWorkerService,
} from "../src/modules/notification/infrastructure/notification-provider-worker.service.js";
import type { DatabaseService } from "../src/platform/database/database.service.js";
import type { IntegrationOutboxService } from "../src/platform/integration/integration-outbox.service.js";
import type { PgmqMessage, PgmqService } from "../src/platform/integration/pgmq.service.js";
import type { IdentityNotificationContactPort } from "../src/modules/identity/application/identity-notification.port.js";

interface FakeJobRecord {
  job_id: string;
  message_id: string;
  channel: "email" | "push";
  account_id: string;
  category: string;
  content: Record<string, unknown>;
  correlation_id: string;
  attempt_count: number;
  state: string;
  next_attempt_at: Date;
  database_now: Date;
  last_error_code?: string | null;
  provider?: string;
  provider_message_id?: string;
}

interface FakeAttemptRecord {
  job_id: string;
  attempt_number: number;
  outcome: string;
  provider: string;
  provider_message_id?: string;
  error_code?: string;
  retryable: boolean;
  latency_ms: number;
}

interface FakeDeadLetterRecord {
  job_id: string;
  final_error_code: string;
  attempt_count: number;
}

interface FakeHarnessOptions {
  messages: PgmqMessage[];
  jobs: FakeJobRecord[];
  emails?: Record<string, string | undefined>;
  deviceTokens?: Record<string, string[]>;
  dailyPushCounts?: Record<string, number>;
  provider: NotificationProviderPort;
  pushProvider?: NotificationPushProviderPort;
}

function createWorkerHarness(options: FakeHarnessOptions) {
  const jobsById = new Map<string, FakeJobRecord>(options.jobs.map((job) => [job.job_id, { ...job }]));
  const attempts: FakeAttemptRecord[] = [];
  const deadLetters: FakeDeadLetterRecord[] = [];
  const channelUpdates: Array<{ messageId: string; channel: string; set: Record<string, unknown> }> = [];
  const deactivatedTokens: Array<{ accountId: string; tokens: string[] }> = [];
  const outboxEvents: Array<Record<string, unknown>> = [];
  const archivedMsgIds: string[] = [];
  const visibilityUpdates: Array<{ msgId: string; delaySeconds: number }> = [];
  const dlqMessages: Array<{ queue: string; payload: Record<string, unknown> }> = [];
  const dailyCountQueries: Array<{ accountIds: string[]; dayStart: Date; dayEnd: Date }> = [];

  const createTransactionMock = () => {
    const tx = {
      selectFrom(table: string) {
        const filters: Array<{ column: string; op: string; value: unknown }> = [];
        let isGrouped = false;
        const query = {
          innerJoin() {
            return query;
          },
          select() {
            return query;
          },
          where(column: string, op: string, value: unknown) {
            filters.push({ column, op, value });
            return query;
          },
          groupBy() {
            isGrouped = true;
            return query;
          },
          orderBy() {
            return query;
          },
          forUpdate() {
            return query;
          },
          executeTakeFirst() {
            const jobId = filters.find((f) => f.column === "job.job_id" || f.column === "job_id")?.value;
            if (typeof jobId !== "string") return Promise.resolve(undefined);
            const job = jobsById.get(jobId);
            return Promise.resolve(job ? { ...job } : undefined);
          },
          executeTakeFirstOrThrow() {
            const jobId = filters.find((f) => f.column === "job.job_id" || f.column === "job_id")?.value;
            const job = typeof jobId === "string" ? jobsById.get(jobId) : undefined;
            if (job === undefined) return Promise.reject(new Error(`Job not found: ${String(jobId)}`));
            return Promise.resolve({ ...job });
          },
          execute() {
            if (table === "notification.device_tokens") {
              const accountId = filters.find((f) => f.column === "account_id")?.value;
              const tokens = typeof accountId === "string" ? (options.deviceTokens?.[accountId] ?? []) : [];
              return Promise.resolve(tokens.map((expo_push_token) => ({ expo_push_token })));
            }
            if (table === "notification.provider_jobs as job" && isGrouped) {
              const accountIds = (filters.find((f) => f.column === "message.account_id")?.value as string[]) ?? [];
              const dayStart = filters.find((f) => f.column === "job.submitted_at" && f.op === ">=")?.value as Date;
              const dayEnd = filters.find((f) => f.column === "job.submitted_at" && f.op === "<")?.value as Date;
              dailyCountQueries.push({ accountIds: [...accountIds], dayStart, dayEnd });
              const rows: Array<{ account_id: string; sent_count: number }> = [];
              for (const accountId of accountIds) {
                const count = options.dailyPushCounts?.[accountId] ?? 0;
                if (count > 0) rows.push({ account_id: accountId, sent_count: count });
              }
              return Promise.resolve(rows);
            }
            return Promise.resolve([]);
          },
        };
        return query;
      },
      insertInto(table: string) {
        return {
          values(value: Record<string, unknown>) {
            return {
              execute() {
                if (table === "notification.provider_attempts") {
                  attempts.push(value as unknown as FakeAttemptRecord);
                } else if (table === "notification.provider_dead_letters") {
                  deadLetters.push(value as unknown as FakeDeadLetterRecord);
                }
                return Promise.resolve();
              },
            };
          },
        };
      },
      updateTable(table: string) {
        let updates: Record<string, unknown> = {};
        const filters: Array<{ column: string; value: unknown }> = [];
        const query = {
          set(values: Record<string, unknown>) {
            updates = values;
            return query;
          },
          where(column: string, _op: string, value: unknown) {
            filters.push({ column, value });
            return query;
          },
          executeTakeFirstOrThrow() {
            if (table === "notification.provider_jobs") {
              const jobId = filters.find((f) => f.column === "job_id")?.value;
              const job = typeof jobId === "string" ? jobsById.get(jobId) : undefined;
              if (job === undefined) return Promise.reject(new Error(`Job not found: ${String(jobId)}`));
              Object.assign(job, updates);
            } else if (table === "notification.message_channels") {
              const messageIdVal = filters.find((f) => f.column === "message_id")?.value;
              const channelVal = filters.find((f) => f.column === "channel")?.value;
              const messageId = typeof messageIdVal === "string" ? messageIdVal : "";
              const channel = typeof channelVal === "string" ? channelVal : "";
              channelUpdates.push({ messageId, channel, set: updates });
            }
            return Promise.resolve();
          },
          execute() {
            if (table === "notification.device_tokens") {
              const accountIdVal = filters.find((f) => f.column === "account_id")?.value;
              const accountId = typeof accountIdVal === "string" ? accountIdVal : "";
              const tokens = (filters.find((f) => f.column === "expo_push_token")?.value as string[]) ?? [];
              deactivatedTokens.push({ accountId, tokens });
            }
            return Promise.resolve();
          },
        };
        return query;
      },
    };
    return tx;
  };

  let activeTransactions = 0;
  let maxConcurrentTransactions = 0;
  const database = {
    db: {},
    async transaction<T>(work: (tx: unknown) => Promise<T>): Promise<T> {
      activeTransactions += 1;
      maxConcurrentTransactions = Math.max(maxConcurrentTransactions, activeTransactions);
      try {
        return await work(createTransactionMock());
      } finally {
        activeTransactions -= 1;
      }
    },
  } as unknown as DatabaseService;

  const outbox = {
    append(_tx: unknown, event: Record<string, unknown>) {
      outboxEvents.push(event);
      return Promise.resolve();
    },
  } as unknown as IntegrationOutboxService;

  const pgmq = {
    read() {
      return Promise.resolve(options.messages);
    },
    archive(_tx: unknown, _queue: string, msgId: string) {
      archivedMsgIds.push(msgId);
      return Promise.resolve();
    },
    setVisibility(_tx: unknown, _queue: string, msgId: string, delaySeconds: number) {
      visibilityUpdates.push({ msgId, delaySeconds });
      return Promise.resolve();
    },
    sendMessage(_tx: unknown, queue: string, payload: Record<string, unknown>) {
      dlqMessages.push({ queue, payload });
      return Promise.resolve();
    },
  } as unknown as PgmqService;

  const contacts: IdentityNotificationContactPort = {
    getDeliverableEmail(_tx, accountId) {
      return Promise.resolve(options.emails?.[accountId]);
    },
    listDeliverableEmails(_tx, accountIds) {
      const resolved = new Map<string, string>();
      for (const accountId of accountIds) {
        const email = options.emails?.[accountId];
        if (email !== undefined) resolved.set(accountId, email);
      }
      return Promise.resolve(resolved);
    },
  };

  const worker = new NotificationProviderWorkerService(
    database,
    outbox,
    pgmq,
    contacts,
    options.provider,
    options.pushProvider,
  );

  return {
    worker,
    jobsById,
    attempts,
    deadLetters,
    channelUpdates,
    deactivatedTokens,
    outboxEvents,
    archivedMsgIds,
    visibilityUpdates,
    dlqMessages,
    dailyCountQueries,
    getMaxConcurrentTransactions: () => maxConcurrentTransactions,
  };
}

function makeMessage(msgId: number, jobId: unknown): PgmqMessage {
  return {
    msgId: String(msgId),
    readCount: 1,
    message: jobId === undefined ? {} : { jobId },
  };
}

function makeJob(index: number, overrides: Partial<FakeJobRecord> = {}): FakeJobRecord {
  const now = new Date("2026-12-19T00:00:00Z");
  return {
    job_id: `job-${index}`,
    message_id: `msg-${index}`,
    channel: "email",
    account_id: `acc-${index}`,
    category: "panda_news",
    content: { kind: "panda_news", pandaName: "花花", pandaSlug: "huahua", title: "新动态" },
    correlation_id: `corr-${index}`,
    attempt_count: 0,
    state: "pending",
    next_attempt_at: now,
    database_now: now,
    ...overrides,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("NotificationProviderWorkerService", () => {
  it("dispatches 10 mocked 200ms provider calls in bounded waves of 5 (~400ms vs ~2000ms sequential)", async () => {
    const messages = Array.from({ length: 10 }, (_, idx) => makeMessage(idx + 1, `job-${idx + 1}`));
    const jobs = Array.from({ length: 10 }, (_, idx) => makeJob(idx + 1));
    const emails = Object.fromEntries(jobs.map((job) => [job.account_id, `${job.account_id}@example.test`]));

    let inFlight = 0;
    let maxInFlight = 0;
    const provider: NotificationProviderPort = {
      async sendEmail(input: NotificationEmailInput): Promise<NotificationEmailResult> {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await delay(200);
        inFlight -= 1;
        return { provider: "resend", providerMessageId: `email-${input.jobId}` };
      },
    };

    const harness = createWorkerHarness({ messages, jobs, emails, provider });
    const startedAt = Date.now();
    const result = await harness.worker.processBatch(10);
    const elapsedMs = Date.now() - startedAt;

    expect(result).toEqual({
      received: 10,
      submitted: 10,
      retried: 0,
      deadLettered: 0,
      suppressed: 0,
      duplicates: 0,
      deferred: 0,
    });
    expect(maxInFlight).toBe(5);
    expect(harness.getMaxConcurrentTransactions()).toBe(1);
    expect(elapsedMs).toBeLessThan(900);
    expect(harness.archivedMsgIds).toHaveLength(10);
    expect(harness.outboxEvents).toHaveLength(10);
  });

  it("isolates retryable, terminal, and unexpected provider errors without canceling healthy jobs", async () => {
    const messages = [
      makeMessage(1, "job-ok"),
      makeMessage(2, "job-retryable"),
      makeMessage(3, "job-terminal"),
      makeMessage(4, "job-unexpected"),
      makeMessage(5, "job-max-attempts"),
    ];
    const jobs = [
      makeJob(1, { job_id: "job-ok", message_id: "msg-ok", account_id: "acc-1" }),
      makeJob(2, { job_id: "job-retryable", message_id: "msg-retryable", account_id: "acc-2" }),
      makeJob(3, { job_id: "job-terminal", message_id: "msg-terminal", account_id: "acc-3" }),
      makeJob(4, { job_id: "job-unexpected", message_id: "msg-unexpected", account_id: "acc-4" }),
      makeJob(5, { job_id: "job-max-attempts", message_id: "msg-max", account_id: "acc-5", attempt_count: 3 }),
    ];
    const emails = Object.fromEntries(jobs.map((job) => [job.account_id, `${job.account_id}@example.test`]));

    const provider: NotificationProviderPort = {
      async sendEmail(input: NotificationEmailInput): Promise<NotificationEmailResult> {
        await delay(20);
        if (input.jobId === "job-retryable") {
          throw new NotificationProviderError("resend_http_503", true, "Temporary outage");
        }
        if (input.jobId === "job-terminal") {
          throw new NotificationProviderError("resend_http_400", false, "Invalid payload");
        }
        if (input.jobId === "job-unexpected") {
          throw new Error("socket closed unexpectedly");
        }
        if (input.jobId === "job-max-attempts") {
          throw new NotificationProviderError("resend_transport", true, "Timed out on final attempt");
        }
        return { provider: "resend", providerMessageId: "resend-msg-ok" };
      },
    };

    const harness = createWorkerHarness({ messages, jobs, emails, provider });
    const result = await harness.worker.processBatch(10);

    expect(result).toEqual({
      received: 5,
      submitted: 1,
      retried: 2,
      deadLettered: 2,
      suppressed: 0,
      duplicates: 0,
      deferred: 0,
    });

    expect(harness.jobsById.get("job-ok")?.state).toBe("submitted");
    expect(harness.jobsById.get("job-retryable")?.state).toBe("retrying");
    expect(harness.jobsById.get("job-unexpected")).toMatchObject({
      state: "retrying",
      last_error_code: "notification_provider_unknown",
    });
    expect(harness.jobsById.get("job-terminal")?.state).toBe("dead_lettered");
    expect(harness.jobsById.get("job-max-attempts")?.state).toBe("dead_lettered");

    expect(harness.visibilityUpdates).toEqual([
      { msgId: "2", delaySeconds: 60 },
      { msgId: "4", delaySeconds: 60 },
    ]);
    expect(harness.archivedMsgIds).toEqual(["1", "3", "5"]);
    expect(harness.dlqMessages).toEqual([
      { queue: "notification_provider_dlq", payload: { jobId: "job-terminal", errorCode: "resend_http_400" } },
      { queue: "notification_provider_dlq", payload: { jobId: "job-max-attempts", errorCode: "resend_transport" } },
    ]);
    expect(harness.deadLetters).toHaveLength(2);
  });

  it("deduplicates repeated jobId messages within one batch and archives the duplicate after phase three", async () => {
    const messages = [makeMessage(10, "job-dup"), makeMessage(11, "job-dup")];
    const jobs = [makeJob(1, { job_id: "job-dup", message_id: "msg-dup", account_id: "acc-dup" })];
    const emails = { "acc-dup": "dup@example.test" };

    let sendCount = 0;
    const provider: NotificationProviderPort = {
      async sendEmail(input: NotificationEmailInput): Promise<NotificationEmailResult> {
        sendCount += 1;
        await delay(30);
        return { provider: "resend", providerMessageId: `id-${input.jobId}` };
      },
    };

    const harness = createWorkerHarness({ messages, jobs, emails, provider });
    const result = await harness.worker.processBatch(10);

    expect(sendCount).toBe(1);
    expect(result).toEqual({
      received: 2,
      submitted: 1,
      retried: 0,
      deadLettered: 0,
      suppressed: 0,
      duplicates: 1,
      deferred: 0,
    });
    expect(harness.archivedMsgIds).toEqual(["10", "11"]);
  });

  it("handles phase-one duplicates, deferred jobs, missing contacts, push deactivation, and malformed payloads", async () => {
    const now = new Date("2026-12-19T00:00:00Z");
    const future = new Date("2026-12-19T00:01:30Z");

    const messages = [
      makeMessage(1, "job-already-submitted"),
      makeMessage(2, "job-deferred"),
      makeMessage(3, "job-no-email"),
      makeMessage(4, "job-no-tokens"),
      makeMessage(5, "job-push-mixed"),
      makeMessage(6, "job-push-all-stale"),
    ];
    const jobs = [
      makeJob(1, { job_id: "job-already-submitted", state: "submitted" }),
      makeJob(2, { job_id: "job-deferred", next_attempt_at: future, database_now: now }),
      makeJob(3, { job_id: "job-no-email", account_id: "acc-missing-email" }),
      makeJob(4, { job_id: "job-no-tokens", channel: "push", account_id: "acc-no-tokens" }),
      makeJob(5, { job_id: "job-push-mixed", channel: "push", account_id: "acc-push-1" }),
      makeJob(6, { job_id: "job-push-all-stale", channel: "push", account_id: "acc-push-2" }),
    ];

    const pushProvider: NotificationPushProviderPort = {
      sendPush(input: NotificationPushInput): Promise<NotificationPushResult> {
        if (input.jobId === "job-push-mixed") {
          return Promise.resolve({
            provider: "expo",
            deliveredTicketIds: ["ticket-1"],
            unregisteredTokens: ["ExponentPushToken[stale-1]"],
          });
        }
        return Promise.resolve({
          provider: "expo",
          deliveredTicketIds: [],
          unregisteredTokens: ["ExponentPushToken[stale-2]"],
        });
      },
    };

    const harness = createWorkerHarness({
      messages,
      jobs,
      emails: {},
      deviceTokens: {
        "acc-no-tokens": [],
        "acc-push-1": ["ExponentPushToken[ok-1]", "ExponentPushToken[stale-1]"],
        "acc-push-2": ["ExponentPushToken[stale-2]"],
      },
      provider: {
        sendEmail: () => Promise.reject(new Error("should not send email")),
      },
      pushProvider,
    });

    const result = await harness.worker.processBatch(10);
    expect(result).toEqual({
      received: 6,
      submitted: 1,
      retried: 0,
      deadLettered: 0,
      suppressed: 3,
      duplicates: 1,
      deferred: 1,
    });
    expect(harness.visibilityUpdates).toEqual([{ msgId: "2", delaySeconds: 90 }]);
    expect(harness.deactivatedTokens).toEqual([
      { accountId: "acc-push-1", tokens: ["ExponentPushToken[stale-1]"] },
      { accountId: "acc-push-2", tokens: ["ExponentPushToken[stale-2]"] },
    ]);
    expect(harness.jobsById.get("job-no-email")?.last_error_code).toBe("email_unavailable");
    expect(harness.jobsById.get("job-no-tokens")?.last_error_code).toBe("device_token_unavailable");
    expect(harness.jobsById.get("job-push-all-stale")?.last_error_code).toBe("device_not_registered");
  });

  it("rejects malformed queue payloads in phase one before starting any external HTTP calls", async () => {
    let providerCalls = 0;
    const harness = createWorkerHarness({
      messages: [makeMessage(1, "job-1"), makeMessage(2, undefined)],
      jobs: [makeJob(1)],
      emails: { "acc-1": "user@example.test" },
      provider: {
        sendEmail() {
          providerCalls += 1;
          return Promise.resolve({ provider: "resend", providerMessageId: "id-1" });
        },
      },
    });

    await expect(harness.worker.processBatch(10)).rejects.toThrow(
      "Notification provider queue message is missing jobId",
    );
    expect(providerCalls).toBe(0);
  });

  it("computes CST calendar day bounds accurately across UTC+8 midnight", () => {
    expect(cstDayBounds(new Date("2026-12-19T15:59:59.999Z"))).toEqual({
      start: new Date("2026-12-18T16:00:00.000Z"),
      end: new Date("2026-12-19T16:00:00.000Z"),
    });
    expect(cstDayBounds(new Date("2026-12-19T16:00:00.000Z"))).toEqual({
      start: new Date("2026-12-19T16:00:00.000Z"),
      end: new Date("2026-12-20T16:00:00.000Z"),
    });
  });

  it("loads daily push counts in one batched query and caps non-correction pushes at 3 per CST day", async () => {
    const databaseNow = new Date("2026-12-19T16:00:00.000Z");
    const sentJobIds: string[] = [];
    const messages = [
      makeMessage(1, "job-a-1"),
      makeMessage(2, "job-a-2"),
      makeMessage(3, "job-a-3"),
      makeMessage(4, "job-b-1"),
    ];
    const jobs = [
      makeJob(1, { job_id: "job-a-1", message_id: "msg-a-1", channel: "push", account_id: "acc-a", category: "panda_news", database_now: databaseNow }),
      makeJob(2, { job_id: "job-a-2", message_id: "msg-a-2", channel: "push", account_id: "acc-a", category: "venue_news", database_now: databaseNow }),
      makeJob(3, { job_id: "job-a-3", message_id: "msg-a-3", channel: "push", account_id: "acc-a", category: "panda_news", database_now: databaseNow }),
      makeJob(4, { job_id: "job-b-1", message_id: "msg-b-1", channel: "push", account_id: "acc-b", category: "panda_news", database_now: databaseNow }),
    ];

    const harness = createWorkerHarness({
      messages,
      jobs,
      dailyPushCounts: { "acc-a": 2, "acc-b": 0 },
      deviceTokens: {
        "acc-a": ["ExponentPushToken[a]"],
        "acc-b": ["ExponentPushToken[b]"],
      },
      provider: { sendEmail: () => Promise.reject(new Error("unused")) },
      pushProvider: {
        sendPush(input) {
          sentJobIds.push(input.jobId);
          return Promise.resolve({ provider: "expo", deliveredTicketIds: [`t-${input.jobId}`], unregisteredTokens: [] });
        },
      },
    });

    const result = await harness.worker.processBatch(10);
    expect(result).toEqual({
      received: 4,
      submitted: 2,
      retried: 0,
      deadLettered: 0,
      suppressed: 2,
      duplicates: 0,
      deferred: 0,
    });
    expect(harness.dailyCountQueries).toEqual([
      {
        accountIds: ["acc-a", "acc-b"],
        dayStart: new Date("2026-12-19T16:00:00.000Z"),
        dayEnd: new Date("2026-12-20T16:00:00.000Z"),
      },
    ]);
    expect(sentJobIds).toEqual(["job-a-1", "job-b-1"]);
    expect(harness.jobsById.get("job-a-2")).toMatchObject({ state: "suppressed", last_error_code: DAILY_PUSH_CAP_REASON });
    expect(harness.jobsById.get("job-a-3")).toMatchObject({ state: "suppressed", last_error_code: DAILY_PUSH_CAP_REASON });
    const pushUpdates = harness.channelUpdates
      .filter((item) => item.channel === "push")
      .map((item) => ({
        messageId: item.messageId,
        state: item.set.state,
        suppression_reason: item.set.suppression_reason,
      }));
    expect(pushUpdates).toEqual([
      { messageId: "msg-a-2", state: "suppressed", suppression_reason: DAILY_PUSH_CAP_REASON },
      { messageId: "msg-a-3", state: "suppressed", suppression_reason: DAILY_PUSH_CAP_REASON },
      { messageId: "msg-a-1", state: "submitted", suppression_reason: undefined },
      { messageId: "msg-b-1", state: "submitted", suppression_reason: undefined },
    ]);
    expect(harness.channelUpdates.some((item) => item.channel === "station")).toBe(false);
  });

  it("prioritizes correction pushes ahead of normal categories and keeps correction exempt from daily cap", async () => {
    const sentJobIds: string[] = [];
    const messages = [makeMessage(1, "job-news"), makeMessage(2, "job-correction")];
    const jobs = [
      makeJob(1, { job_id: "job-news", message_id: "msg-news", channel: "push", account_id: "acc-1", category: "panda_news" }),
      makeJob(2, {
        job_id: "job-correction",
        message_id: "msg-correction",
        channel: "push",
        account_id: "acc-1",
        category: "correction",
        content: { kind: "publication_control", action: "taken_down", resourceKind: "panda", resourceId: "p1" },
      }),
    ];

    const harness = createWorkerHarness({
      messages,
      jobs,
      dailyPushCounts: { "acc-1": 3 },
      deviceTokens: { "acc-1": ["ExponentPushToken[c]"] },
      provider: { sendEmail: () => Promise.reject(new Error("unused")) },
      pushProvider: {
        sendPush(input) {
          sentJobIds.push(input.jobId);
          return Promise.resolve({ provider: "expo", deliveredTicketIds: [`t-${input.jobId}`], unregisteredTokens: [] });
        },
      },
    });

    const result = await harness.worker.processBatch(10);
    expect(result).toEqual({
      received: 2,
      submitted: 1,
      retried: 0,
      deadLettered: 0,
      suppressed: 1,
      duplicates: 0,
      deferred: 0,
    });
    expect(sentJobIds).toEqual(["job-correction"]);
    expect(harness.jobsById.get("job-news")).toMatchObject({ state: "suppressed", last_error_code: DAILY_PUSH_CAP_REASON });
  });

  it("routes merged birthday digest pushes to /notifications and single-panda birthdays to /pandas/<slug>", async () => {
    const sent: NotificationPushInput[] = [];
    const messages = [makeMessage(1, "job-single"), makeMessage(2, "job-digest")];
    const jobs = [
      makeJob(1, {
        job_id: "job-single",
        message_id: "msg-single",
        channel: "push",
        account_id: "acc-1",
        category: "birthday_reminder",
        content: { kind: "birthday_reminder", pandaId: "p1", pandaSlug: "he-hua", pandaName: "和花", age: 6, leadDays: 0 },
      }),
      makeJob(2, {
        job_id: "job-digest",
        message_id: "msg-digest",
        channel: "push",
        account_id: "acc-2",
        category: "birthday_reminder",
        content: {
          kind: "birthday_reminder",
          birthdayDate: "2026-07-04",
          leadDays: 0,
          count: 3,
          pandas: [
            { pandaId: "p1", pandaSlug: "he-hua", pandaName: "和花", age: 6 },
            { pandaId: "p2", pandaSlug: "meng-lan", pandaName: "萌兰", age: 11 },
            { pandaId: "p3", pandaSlug: "fu-bao", pandaName: "福宝", age: 6 },
          ],
          summary: "和花、萌兰等 3 只关注熊猫",
        },
      }),
    ];

    const harness = createWorkerHarness({
      messages,
      jobs,
      deviceTokens: {
        "acc-1": ["ExponentPushToken[1]"],
        "acc-2": ["ExponentPushToken[2]"],
      },
      provider: { sendEmail: () => Promise.reject(new Error("unused")) },
      pushProvider: {
        sendPush(input) {
          sent.push(input);
          return Promise.resolve({ provider: "expo", deliveredTicketIds: [`t-${input.jobId}`], unregisteredTokens: [] });
        },
      },
    });

    await harness.worker.processBatch(10);
    expect(sent[0]?.title).toBe("今天是和花6岁生日");
    expect(sent[0]?.data.route).toBe("/pandas/he-hua");
    expect(sent[1]?.title).toBe("今天有 3 只关注的熊猫过生日");
    expect(sent[1]?.body).toBe("和花、萌兰等 3 只关注熊猫，点击查看。");
    expect(sent[1]?.data.route).toBe("/notifications");
  });
});
