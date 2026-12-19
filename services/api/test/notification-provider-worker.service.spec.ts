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
import { NotificationProviderWorkerService } from "../src/modules/notification/infrastructure/notification-provider-worker.service.js";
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

  const createTransactionMock = () => {
    const tx = {
      selectFrom(table: string) {
        const filters: Array<{ column: string; value: unknown }> = [];
        const query = {
          innerJoin() {
            return query;
          },
          select() {
            return query;
          },
          where(column: string, _op: string, value: unknown) {
            filters.push({ column, value });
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
});
