import { Module } from "@nestjs/common";
import { ExpressAdapter, type NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import type { IncomingMessage, ServerResponse } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureApplication } from "../src/bootstrap.js";
import {
  CONTRIBUTION_PORT,
  ContributionApplication,
  MAX_ASSERTION_SOURCE_KEYS,
  MAX_ASSERTION_VALUE_BYTES,
  MAX_ASSERTION_VALUE_DEPTH,
  MAX_CONTRIBUTION_ASSERTIONS,
  MAX_CONTRIBUTION_SOURCES,
  validateAssertionValue,
  type ContributionJsonValue,
  type ContributionRecord,
  type ContributionRepository,
  type SubmitContributionInput,
} from "../src/modules/contribution/application/contribution.application.js";
import { ContributionController } from "../src/modules/contribution/http/contribution.controller.js";
import { PostgresContributionRepository } from "../src/modules/contribution/infrastructure/postgres-contribution.repository.js";
import { setActorContext } from "../src/modules/identity/http/request-actor.js";
import type { PandaReferencePort } from "../src/modules/panda/application/panda.application.js";
import { ConfigModule } from "../src/platform/config/config.module.js";
import { MAX_BIND_PARAMETERS } from "../src/platform/database/insert-in-chunks.js";
import type { DatabaseService } from "../src/platform/database/database.service.js";
import { DomainError } from "../src/platform/errors/domain-error.js";
import { HttpPlatformModule } from "../src/platform/http/http-platform.module.js";
import { ObservabilityModule } from "../src/platform/observability/observability.module.js";
import { RequestContextModule } from "../src/platform/request-context/request-context.module.js";
import { injectHttp } from "./inject-http.js";

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const TARGET_PANDA_ID = "22222222-2222-4222-8222-222222222222";
const SUBMISSION_ID = "33333333-3333-4333-8333-333333333333";

function makeRecord(input: SubmitContributionInput): ContributionRecord {
  return {
    submissionId: SUBMISSION_ID,
    submissionType: input.submissionType,
    targetPandaId: input.targetPandaId,
    publicVersionSeen: input.publicVersionSeen,
    revisionNumber: 1,
    status: "submitted",
    submittedAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    submissionType: "correction",
    targetPandaId: TARGET_PANDA_ID,
    publicVersionSeen: "v1",
    assertions: [
      {
        assertionKey: "a0",
        fieldKey: "name",
        value: "inert-marker",
        certainty: "provisional",
        lastVerifiedOn: "2026-01-01",
        sourceKeys: ["s0"],
      },
    ],
    sources: [{ sourceKey: "s0", sourceKind: "other", title: "t", locator: "l" }],
    ...overrides,
  };
}

function makeNestedObject(depth: number): ContributionJsonValue {
  let current: ContributionJsonValue = "leaf";
  for (let i = 0; i < depth; i += 1) {
    current = { nested: current };
  }
  return current;
}

function createHarness() {
  const submitSpy = vi.fn<(input: SubmitContributionInput) => Promise<ContributionRecord>>((input) =>
    Promise.resolve(makeRecord(input)),
  );
  const repository: ContributionRepository = {
    submit: submitSpy,
    listOwn: () => Promise.resolve([]),
    getOwn: () => Promise.resolve(undefined),
    getReviewSurface: () => Promise.resolve(undefined),
  };
  const pandas: PandaReferencePort = {
    exists: vi.fn(() => Promise.resolve(true)),
  };
  const application = new ContributionApplication(repository, pandas);
  return { submitSpy, repository, pandas, application };
}

describe("POST /api/v2/contributions payload and array bounds", () => {
  let app: NestExpressApplication | undefined;
  let submitSpy: ReturnType<typeof createHarness>["submitSpy"];

  beforeEach(async () => {
    process.env.APP_ENV = "test";
    process.env.CORS_ALLOW_ORIGINS = "http://localhost:3000";
    delete process.env.DATABASE_URL;
    delete process.env.SUPABASE_URL;

    const harness = createHarness();
    submitSpy = harness.submitSpy;

    @Module({
      imports: [ConfigModule, RequestContextModule, ObservabilityModule, HttpPlatformModule],
      controllers: [ContributionController],
      providers: [{ provide: CONTRIBUTION_PORT, useValue: harness.application }],
    })
    class TestContributionHttpModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [TestContributionHttpModule],
    }).compile();

    const nestApp = moduleRef.createNestApplication<NestExpressApplication>(new ExpressAdapter(), {
      bufferLogs: true,
    });
    nestApp.use((request: IncomingMessage, _response: ServerResponse, next: () => void) => {
      setActorContext(request, {
        accountId: ACCOUNT_ID,
        sessionId: "44444444-4444-4444-8444-444444444444",
        aal: "aal1",
        authenticatedAt: new Date("2026-01-01T00:00:00.000Z"),
        authenticationMethod: "password",
        capabilities: new Set(["contribution.manage", "contribution.read"]),
      });
      next();
    });
    app = await configureApplication(nestApp);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (app !== undefined) {
      await app.close();
      app = undefined;
    }
  });

  it("accepts a valid 1-source submission with HTTP 201", async () => {
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload(),
    });

    expect(response.statusCode).toBe(201);
    expect(submitSpy).toHaveBeenCalledTimes(1);
  });

  it("accepts null, primitive, array, and nested object assertion values within bounds", async () => {
    const values: unknown[] = [
      null,
      true,
      42,
      "ok",
      [1, "two", false, null],
      makeNestedObject(MAX_ASSERTION_VALUE_DEPTH),
    ];

    for (const value of values) {
      const response = await injectHttp(app!, {
        method: "POST",
        url: "/api/v2/contributions",
        headers: { "content-type": "application/json" },
        payload: validPayload({
          assertions: [
            {
              assertionKey: "a0",
              fieldKey: "name",
              value,
              certainty: "provisional",
              lastVerifiedOn: "2026-01-01",
              sourceKeys: ["s0"],
            },
          ],
        }),
      });
      expect(response.statusCode).toBe(201);
    }
    expect(submitSpy).toHaveBeenCalledTimes(values.length);
  });

  it("rejects 7,500 sources (proof-of-concept payload) with HTTP 400 before hitting repository", async () => {
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload({
        sources: Array.from({ length: 7_500 }, (_, i) => ({
          sourceKey: `s${i}`,
          sourceKind: "other",
          title: "t",
          locator: "l",
        })),
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      status: 400,
      code: "request.validationFailed",
    });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects sources exceeding MAX_CONTRIBUTION_SOURCES with HTTP 400", async () => {
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload({
        sources: Array.from({ length: MAX_CONTRIBUTION_SOURCES + 1 }, (_, i) => ({
          sourceKey: `s${i}`,
          sourceKind: "other",
          title: "t",
          locator: "l",
        })),
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: "request.validationFailed" });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects assertions exceeding MAX_CONTRIBUTION_ASSERTIONS with HTTP 400", async () => {
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload({
        assertions: Array.from({ length: MAX_CONTRIBUTION_ASSERTIONS + 1 }, (_, i) => ({
          assertionKey: `a${i}`,
          fieldKey: "name",
          value: "ok",
          certainty: "provisional",
          lastVerifiedOn: "2026-01-01",
          sourceKeys: ["s0"],
        })),
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: "request.validationFailed" });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects assertion sourceKeys exceeding MAX_ASSERTION_SOURCE_KEYS with HTTP 400", async () => {
    const sourceCount = MAX_ASSERTION_SOURCE_KEYS + 1;
    const sources = Array.from({ length: sourceCount }, (_, i) => ({
      sourceKey: `s${i}`,
      sourceKind: "other",
      title: "t",
      locator: "l",
    }));
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload({
        sources,
        assertions: [
          {
            assertionKey: "a0",
            fieldKey: "name",
            value: "ok",
            certainty: "provisional",
            lastVerifiedOn: "2026-01-01",
            sourceKeys: sources.map((source) => source.sourceKey),
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: "request.validationFailed" });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects assertion.value exceeding MAX_ASSERTION_VALUE_BYTES (including UTF-8 multibyte) with HTTP 400", async () => {
    // 6,000 CJK characters = 18,000 UTF-8 bytes > 16,384 bytes despite string.length < 16,384
    const oversizedUtf8 = "熊".repeat(6_000);
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload({
        assertions: [
          {
            assertionKey: "a0",
            fieldKey: "notes",
            value: oversizedUtf8,
            certainty: "provisional",
            lastVerifiedOn: "2026-01-01",
            sourceKeys: ["s0"],
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: "request.validationFailed" });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects assertion.value exceeding MAX_ASSERTION_VALUE_DEPTH with HTTP 400", async () => {
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload({
        assertions: [
          {
            assertionKey: "a0",
            fieldKey: "notes",
            value: makeNestedObject(MAX_ASSERTION_VALUE_DEPTH + 1),
            certainty: "provisional",
            lastVerifiedOn: "2026-01-01",
            sourceKeys: ["s0"],
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: "request.validationFailed" });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("rejects missing assertion.value with HTTP 400", async () => {
    const response = await injectHttp(app!, {
      method: "POST",
      url: "/api/v2/contributions",
      headers: { "content-type": "application/json" },
      payload: validPayload({
        assertions: [
          {
            assertionKey: "a0",
            fieldKey: "notes",
            certainty: "provisional",
            lastVerifiedOn: "2026-01-01",
            sourceKeys: ["s0"],
          },
        ],
      }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: "request.validationFailed" });
    expect(submitSpy).not.toHaveBeenCalled();
  });
});

describe("ContributionApplication.submit bounds (non-HTTP callers)", () => {
  function baseInput(overrides: Partial<SubmitContributionInput> = {}): SubmitContributionInput {
    return {
      accountId: ACCOUNT_ID,
      submissionType: "correction",
      targetPandaId: TARGET_PANDA_ID,
      publicVersionSeen: "v1",
      assertions: [
        {
          assertionKey: "a0",
          fieldKey: "name",
          value: "ok",
          certainty: "provisional",
          lastVerifiedOn: "2026-01-01",
          sourceKeys: ["s0"],
        },
      ],
      sources: [{ sourceKey: "s0", sourceKind: "other", title: "t", locator: "l" }],
      correlationId: "corr-1",
      ...overrides,
    };
  }

  it("rejects arrays and assertion values that exceed shared bounds with DomainError(invalid)", async () => {
    const { application, submitSpy } = createHarness();

    await expect(
      application.submit(
        baseInput({
          assertions: Array.from({ length: MAX_CONTRIBUTION_ASSERTIONS + 1 }, (_, i) => ({
            assertionKey: `a${i}`,
            fieldKey: "name",
            value: "ok",
            certainty: "provisional",
            lastVerifiedOn: "2026-01-01",
            sourceKeys: ["s0"],
          })),
        }),
      ),
    ).rejects.toMatchObject({ kind: "invalid", code: "contribution.tooManyAssertions" });

    await expect(
      application.submit(
        baseInput({
          sources: Array.from({ length: MAX_CONTRIBUTION_SOURCES + 1 }, (_, i) => ({
            sourceKey: `s${i}`,
            sourceKind: "other",
            title: "t",
            locator: "l",
          })),
        }),
      ),
    ).rejects.toMatchObject({ kind: "invalid", code: "contribution.tooManySources" });

    const manySources = Array.from({ length: MAX_ASSERTION_SOURCE_KEYS + 1 }, (_, i) => ({
      sourceKey: `s${i}`,
      sourceKind: "other" as const,
      title: "t",
      locator: "l",
    }));
    await expect(
      application.submit(
        baseInput({
          sources: manySources,
          assertions: [
            {
              assertionKey: "a0",
              fieldKey: "name",
              value: "ok",
              certainty: "provisional",
              lastVerifiedOn: "2026-01-01",
              sourceKeys: manySources.map((s) => s.sourceKey),
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({ kind: "invalid", code: "contribution.tooManyAssertionSourceKeys" });

    await expect(
      application.submit(
        baseInput({
          assertions: [
            {
              assertionKey: "a0",
              fieldKey: "notes",
              value: "x".repeat(MAX_ASSERTION_VALUE_BYTES + 1),
              certainty: "provisional",
              lastVerifiedOn: "2026-01-01",
              sourceKeys: ["s0"],
            },
          ],
        }),
      ),
    ).rejects.toBeInstanceOf(DomainError);

    const circular: Record<string, unknown> = {};
    circular.self = circular;
    await expect(
      application.submit(
        baseInput({
          assertions: [
            {
              assertionKey: "a0",
              fieldKey: "notes",
              value: circular as unknown as ContributionJsonValue,
              certainty: "provisional",
              lastVerifiedOn: "2026-01-01",
              sourceKeys: ["s0"],
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({ kind: "invalid", code: "contribution.invalidAssertionValue" });

    expect(submitSpy).not.toHaveBeenCalled();
  });

  it("handles circular, undefined, null, and deep inputs cleanly in validateAssertionValue", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(validateAssertionValue(undefined)).toBe("missing");
    expect(validateAssertionValue(circular)).toBe("unserializable");
    expect(validateAssertionValue(null)).toBeUndefined();
    expect(validateAssertionValue(makeNestedObject(MAX_ASSERTION_VALUE_DEPTH))).toBeUndefined();
    expect(validateAssertionValue(makeNestedObject(MAX_ASSERTION_VALUE_DEPTH + 1))).toBe("too_deep");
  });
});

describe("PostgresContributionRepository.submit chunked source inserts", () => {
  it("splits large submitted_sources batches below PostgreSQL bind-parameter limits", async () => {
    const sourceBatchSizes: number[] = [];
    const transaction = {
      insertInto(table: string) {
        return {
          values(rows: unknown) {
            if (table === "community_intake.submitted_sources" && Array.isArray(rows)) {
              sourceBatchSizes.push(rows.length);
            }
            return {
              returning() {
                return {
                  executeTakeFirstOrThrow() {
                    if (table === "community_intake.submissions") {
                      return Promise.resolve({
                        submission_id: SUBMISSION_ID,
                        target_id: TARGET_PANDA_ID,
                        submitted_at: new Date("2026-01-01T00:00:00.000Z"),
                        contributor_status: "submitted",
                      });
                    }
                    return Promise.resolve({ status_event_id: "55555555-5555-4555-8555-555555555555" });
                  },
                };
              },
              execute() {
                return Promise.resolve([]);
              },
            };
          },
        };
      },
      updateTable() {
        return {
          set() {
            return {
              where() {
                return {
                  executeTakeFirstOrThrow() {
                    return Promise.resolve({ numUpdatedRows: 1n });
                  },
                };
              },
            };
          },
        };
      },
    };
    const database = {
      transaction<T>(callback: (tx: unknown) => Promise<T>): Promise<T> {
        return callback(transaction);
      },
    } as unknown as DatabaseService;

    const repo = new PostgresContributionRepository(database);
    const totalSources = 7_500;
    await repo.submit({
      accountId: ACCOUNT_ID,
      submissionType: "correction",
      targetPandaId: TARGET_PANDA_ID,
      publicVersionSeen: "v1",
      assertions: [
        {
          assertionKey: "a0",
          fieldKey: "name",
          value: "inert-marker",
          certainty: "provisional",
          lastVerifiedOn: "2026-01-01",
          sourceKeys: ["s0"],
        },
      ],
      sources: Array.from({ length: totalSources }, (_, i) => ({
        sourceKey: `s${i}`,
        sourceKind: "other",
        title: "t",
        locator: "l",
      })),
      correlationId: "corr-chunk",
    });

    expect(sourceBatchSizes.length).toBeGreaterThan(1);
    expect(sourceBatchSizes.reduce((sum, n) => sum + n, 0)).toBe(totalSources);
    // Each submitted_sources row has 9 columns
    expect(sourceBatchSizes.every((size) => size * 9 <= MAX_BIND_PARAMETERS)).toBe(true);
  });
});
