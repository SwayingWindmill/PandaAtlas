import { ExpressAdapter, type NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import {
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type DatabaseConnection,
  type Driver,
} from "kysely";
import { describe, expect, it } from "vitest";

import { AppModule } from "../src/app.module.js";
import { configureApplication } from "../src/bootstrap.js";
import type { PublicReadPort } from "../src/modules/public-read/application/public-read.application.js";
import { CachingPublicReadRepository } from "../src/modules/public-read/infrastructure/caching-public-read.repository.js";
import { PostgresPublicReadRepository } from "../src/modules/public-read/infrastructure/postgres-public-read.repository.js";
import { loadPublicDeliveryState } from "../src/modules/public-read/infrastructure/public-delivery-state.js";
import { PublicReadCache } from "../src/modules/public-read/infrastructure/public-read-cache.js";
import { DatabaseService } from "../src/platform/database/database.service.js";
import { injectHttp } from "./inject-http.js";

const RELEASE = { releaseId: "release-1", version: "2026.10.28.1" };

function chain(answer: (table: string, many: boolean) => unknown) {
  let table = "";
  const builder: object = new Proxy({}, {
    get(target, prop) {
      if (prop === "selectFrom") {
        return (name: string) => {
          table = name;
          return builder;
        };
      }
      if (prop === "executeTakeFirst") return () => Promise.resolve(answer(table, false));
      if (prop === "execute") return () => Promise.resolve(answer(table, true));
      if (prop === "executeQuery") return () => Promise.resolve({ rows: [] });
      if (prop === "then") return undefined;
      const current = Reflect.get(target, prop) as unknown;
      return current ?? (() => builder);
    },
  });
  return builder;
}

describe("PublicReadCache", () => {
  it("keeps a finished result, and is not held up for long by a load whose request ended", async () => {
    const cache = new PublicReadCache();
    const never = new Promise<string>(() => undefined);
    void cache.remember("listPandas", () => never);

    await expect(cache.remember("listPandas", () => Promise.resolve("pandas"))).resolves.toBe("pandas");
    await expect(cache.remember("listPandas", () => never)).resolves.toBe("pandas");
  });

  it("reads once for many requests that arrive together", async () => {
    let generations = 0;
    let loads = 0;
    const cache = new PublicReadCache({
      loadGeneration: () => {
        generations += 1;
        return Promise.resolve("rel-1");
      },
    });
    const ask = () => cache.remember("listPandaCovers", async () => {
      loads += 1;
      await new Promise((resolve) => setTimeout(resolve, 60));
      return "covers";
    });

    await expect(Promise.all(Array.from({ length: 19 }, ask))).resolves.toEqual(Array(19).fill("covers"));
    expect({ generations, loads }).toEqual({ generations: 1, loads: 1 });
  });

  it("asks the database for the generation once per PoP and TTL, and again after an invalidation", async () => {
    const store = new Map<string, Response>();
    const previous = (globalThis as { caches?: unknown }).caches;
    (globalThis as { caches?: unknown }).caches = {
      default: {
        match: (request: Request) => Promise.resolve(store.get(request.url)?.clone()),
        put: (request: Request, response: Response) => {
          store.set(request.url, response.clone());
          return Promise.resolve();
        },
      },
    };
    try {
      let nowMs = 0;
      let token = "rel-1";
      let reads = 0;
      const isolate = () => new PublicReadCache({
        generationTtlMs: 15_000,
        now: () => nowMs,
        loadGeneration: () => {
          reads += 1;
          return Promise.resolve(token);
        },
      });
      const seen = (cache: PublicReadCache) => cache.remember("release", () => Promise.resolve(token));

      await expect(seen(isolate())).resolves.toBe("rel-1");
      token = "rel-2";
      nowMs = 10_000;
      const joined = isolate();
      await joined.remember("release", () => Promise.resolve("rel-1"));
      expect(reads).toBe(1);

      // The answer is as old as its read, not as its arrival in this isolate.
      nowMs = 15_000;
      await expect(seen(joined)).resolves.toBe("rel-2");
      expect(reads).toBe(2);

      token = "rel-3";
      nowMs = 16_000;
      await isolate().invalidate();
      await expect(seen(joined)).resolves.toBe("rel-3");
      expect(reads).toBe(3);

      // The isolate that invalidates does not go back to the kept answer when its new generation could not be stored.
      const writer = isolate();
      await seen(writer);
      expect(reads).toBe(3);
      token = "rel-4";
      const caches = (globalThis as unknown as { caches: { default: { put: unknown } } }).caches;
      caches.default.put = () => Promise.reject(new Error("down"));
      await writer.invalidate();
      await expect(seen(writer)).resolves.toBe("rel-4");
      expect(reads).toBe(4);
    } finally {
      if (previous === undefined) delete (globalThis as { caches?: unknown }).caches;
      else (globalThis as { caches?: unknown }).caches = previous;
    }
  });

  it("is not held up by a generation read whose request ended, nor set back by one that answers late", async () => {
    const answers: ((token: string) => void)[] = [];
    const cache = new PublicReadCache({
      loadGeneration: () => new Promise<string>((resolve) => answers.push(resolve)),
    });
    const started = async (count: number) => {
      while (answers.length < count) await new Promise((resolve) => setTimeout(resolve, 0));
    };

    const late = cache.remember("k", () => Promise.resolve("late"));
    await started(1);
    const next = cache.remember("k", () => Promise.resolve("new"));
    await started(2);
    answers[1]!("rel-2");
    await expect(next).resolves.toBe("new");

    answers[0]!("rel-1");
    await expect(late).resolves.toBe("new");
    await expect(cache.remember("k", () => Promise.resolve("again"))).resolves.toBe("new");
  });

  it("does not retain a value the caller refuses, and drops everything on invalidate", async () => {
    const cache = new PublicReadCache();
    let calls = 0;
    const load = () => {
      calls += 1;
      return Promise.resolve(calls === 1 ? undefined : "live");
    };

    await expect(cache.remember("snapshot", load, (value) => value !== undefined)).resolves.toBeUndefined();
    await expect(cache.remember("snapshot", load, (value) => value !== undefined)).resolves.toBe("live");
    expect(calls).toBe(2);
    await expect(cache.remember("snapshot", load, (value) => value !== undefined)).resolves.toBe("live");
    expect(calls).toBe(2);

    await cache.invalidate();
    await expect(cache.remember("snapshot", load, (value) => value !== undefined)).resolves.toBe("live");
    expect(calls).toBe(3);
  });

  it("drops another isolate's memory when the shared generation changes", async () => {
    const store = new Map<string, Response>();
    const previous = (globalThis as { caches?: unknown }).caches;
    (globalThis as { caches?: unknown }).caches = {
      default: {
        match: (request: Request) => Promise.resolve(store.get(request.url)?.clone()),
        put: (request: Request, response: Response) => {
          store.set(request.url, response.clone());
          return Promise.resolve();
        },
      },
    };
    try {
      const writer = new PublicReadCache();
      const reader = new PublicReadCache();
      let reads = 0;
      const load = () => {
        reads += 1;
        return Promise.resolve(`release-${reads}`);
      };

      await expect(writer.remember("currentRelease", load)).resolves.toBe("release-1");
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-2");
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-2");
      expect(reads).toBe(2);

      await writer.invalidate();
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-3");
      expect(reads).toBe(3);
    } finally {
      if (previous === undefined) delete (globalThis as { caches?: unknown }).caches;
      else (globalThis as { caches?: unknown }).caches = previous;
    }
  });

  it("shares results between isolates of one Worker version until the delivery generation changes", async () => {
    const store = new Map<string, Response>();
    const previous = (globalThis as { caches?: unknown }).caches;
    (globalThis as { caches?: unknown }).caches = {
      default: {
        match: (request: Request) => Promise.resolve(store.get(request.url)?.clone()),
        put: (request: Request, response: Response) => {
          store.set(request.url, response.clone());
          return Promise.resolve();
        },
      },
    };
    try {
      let token = "rel-1:100|0:";
      let reads = 0;
      let kind = "ok";
      const isolate = (workerVersion?: string) => {
        const cache = new PublicReadCache({ generationTtlMs: 0, loadGeneration: () => Promise.resolve(token) });
        if (workerVersion !== undefined) cache.shareWithin(workerVersion);
        return () => cache.rememberShared("panda:乐乐", () => {
          reads += 1;
          return Promise.resolve({ kind, read: reads });
        }, (value) => value.kind === "ok");
      };

      await expect(isolate("v1")()).resolves.toEqual({ kind: "ok", read: 1 });
      const second = isolate("v1");
      await expect(second()).resolves.toEqual({ kind: "ok", read: 1 });
      await expect(isolate("v2")()).resolves.toEqual({ kind: "ok", read: 2 });
      await expect(isolate()()).resolves.toEqual({ kind: "ok", read: 3 });

      token = "rel-2:200|0:";
      kind = "not_found";
      await expect(second()).resolves.toEqual({ kind: "not_found", read: 4 });
      await expect(isolate("v1")()).resolves.toEqual({ kind: "not_found", read: 5 });

      // A release during the load: the value may mix both releases, so no other isolate gets it.
      const moving = new PublicReadCache({ generationTtlMs: 0, loadGeneration: () => Promise.resolve(token) });
      moving.shareWithin("v1");
      token = "rel-3:300|0:";
      await moving.rememberShared("panda:乐乐", async () => {
        token = "rel-4:400|0:";
        await moving.remember("other", () => Promise.resolve("other"));
        return { kind: "ok", read: -1 };
      }, () => true);
      token = "rel-3:300|0:";
      kind = "ok";
      await expect(isolate("v1")()).resolves.toEqual({ kind: "ok", read: 6 });

      (globalThis as { caches?: unknown }).caches = {
        default: { match: () => Promise.reject(new Error("down")), put: () => Promise.reject(new Error("down")) },
      };
      await expect(isolate("v1")()).resolves.toEqual({ kind: "ok", read: 7 });
    } finally {
      if (previous === undefined) delete (globalThis as { caches?: unknown }).caches;
      else (globalThis as { caches?: unknown }).caches = previous;
    }
  });

  it("revalidates against DB generation without caches.default and keeps cached values when unchanged", async () => {
    const previous = (globalThis as { caches?: unknown }).caches;
    delete (globalThis as { caches?: unknown }).caches;
    try {
      let nowMs = 1_000;
      let token = "rel-1:100|none";
      let generationLoads = 0;
      let valueLoads = 0;
      const cache = new PublicReadCache({
        generationTtlMs: 15_000,
        now: () => nowMs,
        loadGeneration: () => {
          generationLoads += 1;
          return Promise.resolve(token);
        },
      });
      const load = () => {
        valueLoads += 1;
        return Promise.resolve(`val-${valueLoads}`);
      };

      await expect(cache.remember("currentRelease", load)).resolves.toBe("val-1");
      expect(generationLoads).toBe(1);
      expect(valueLoads).toBe(1);

      nowMs += 14_999;
      await expect(cache.remember("currentRelease", load)).resolves.toBe("val-1");
      expect(generationLoads).toBe(1);
      expect(valueLoads).toBe(1);

      nowMs += 1;
      await expect(cache.remember("currentRelease", load)).resolves.toBe("val-1");
      expect(generationLoads).toBe(2);
      expect(valueLoads).toBe(1);

      token = "rel-2:200|none";
      nowMs += 15_000;
      await expect(cache.remember("currentRelease", load)).resolves.toBe("val-2");
      expect(generationLoads).toBe(3);
      expect(valueLoads).toBe(2);
    } finally {
      if (previous !== undefined) (globalThis as { caches?: unknown }).caches = previous;
    }
  });

  it("stamps remoteCheckedAt at request start so a slow DB read cannot extend past TTL", async () => {
    const previous = (globalThis as { caches?: unknown }).caches;
    delete (globalThis as { caches?: unknown }).caches;
    try {
      let nowMs = 0;
      let token = "rel-1:0|0:";
      let generationLoads = 0;
      let resolveSlow: ((value: string) => void) | undefined;
      const cache = new PublicReadCache({
        generationTtlMs: 15_000,
        now: () => nowMs,
        loadGeneration: () => {
          generationLoads += 1;
          if (generationLoads === 1) {
            return new Promise<string>((resolve) => {
              resolveSlow = resolve;
            });
          }
          return Promise.resolve(token);
        },
      });

      const first = cache.remember("currentRelease", () => Promise.resolve("v1"));
      await new Promise((resolve) => setTimeout(resolve, 0));
      nowMs = 2_000;
      resolveSlow?.(token);
      await expect(first).resolves.toBe("v1");
      expect(generationLoads).toBe(1);

      token = "rel-2:100|0:";
      nowMs = 14_999;
      await expect(cache.remember("currentRelease", () => Promise.resolve("v2"))).resolves.toBe("v1");
      expect(generationLoads).toBe(1);

      nowMs = 15_000;
      await expect(cache.remember("currentRelease", () => Promise.resolve("v2"))).resolves.toBe("v2");
      expect(generationLoads).toBe(2);
    } finally {
      if (previous !== undefined) (globalThis as { caches?: unknown }).caches = previous;
    }
  });

  it("combines caches.default with DB generation revalidation for same-PoP and cross-PoP updates", async () => {
    const store = new Map<string, Response>();
    const previous = (globalThis as { caches?: unknown }).caches;
    (globalThis as { caches?: unknown }).caches = {
      default: {
        match: (request: Request) => Promise.resolve(store.get(request.url)?.clone()),
        put: (request: Request, response: Response) => {
          store.set(request.url, response.clone());
          return Promise.resolve();
        },
      },
    };
    try {
      let nowMs = 0;
      let token = "rel-1:100|0:";
      let reads = 0;
      const load = () => {
        reads += 1;
        return Promise.resolve(`release-${reads}`);
      };
      const writer = new PublicReadCache({
        generationTtlMs: 15_000,
        now: () => nowMs,
        loadGeneration: () => Promise.resolve(token),
      });
      const reader = new PublicReadCache({
        generationTtlMs: 15_000,
        now: () => nowMs,
        loadGeneration: () => Promise.resolve(token),
      });

      await expect(writer.remember("currentRelease", load)).resolves.toBe("release-1");
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-2");
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-2");
      expect(reads).toBe(2);

      // Same-PoP invalidate clears reader within TTL via caches.default.
      nowMs = 1_000;
      await writer.invalidate();
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-3");
      expect(reads).toBe(3);

      // Cross-PoP DB-only change (no caches.default bump) takes effect when TTL elapses.
      token = "rel-2:200|0:";
      nowMs = 15_999;
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-3");
      nowMs = 16_000;
      await expect(reader.remember("currentRelease", load)).resolves.toBe("release-4");
      expect(reads).toBe(4);
    } finally {
      if (previous === undefined) delete (globalThis as { caches?: unknown }).caches;
      else (globalThis as { caches?: unknown }).caches = previous;
    }
  });

  it("retries a generation load after rejection, and ignores stale double-invalidated loads", async () => {
    const previous = (globalThis as { caches?: unknown }).caches;
    delete (globalThis as { caches?: unknown }).caches;
    try {
      let nowMs = 0;
      let generationLoads = 0;
      let resolveL1: ((value: string) => void) | undefined;
      let resolveL2: ((value: string) => void) | undefined;
      let markL1Started: (() => void) | undefined;
      let markL2Started: (() => void) | undefined;
      const l1Started = new Promise<void>((resolve) => {
        markL1Started = resolve;
      });
      const l2Started = new Promise<void>((resolve) => {
        markL2Started = resolve;
      });
      const cache = new PublicReadCache({
        generationTtlMs: 15_000,
        now: () => nowMs,
        loadGeneration: () => {
          generationLoads += 1;
          if (generationLoads <= 2) {
            return Promise.resolve("gen-1");
          }
          if (generationLoads === 3) {
            return Promise.reject(new Error("db hiccup"));
          }
          if (generationLoads === 4) {
            markL1Started?.();
            return new Promise<string>((resolve) => {
              resolveL1 = resolve;
            });
          }
          if (generationLoads === 5) {
            markL2Started?.();
            return new Promise<string>((resolve) => {
              resolveL2 = resolve;
            });
          }
          return Promise.resolve("gen-2");
        },
      });

      await expect(cache.remember("k", () => Promise.resolve("v1"))).resolves.toBe("v1");
      expect(generationLoads).toBe(1);

      nowMs = 15_000;
      await expect(cache.remember("k", () => Promise.resolve("v2"))).resolves.toBe("v1");
      expect(generationLoads).toBe(2);

      nowMs = 30_000;
      await expect(cache.remember("k", () => Promise.resolve("v3"))).rejects.toThrow("db hiccup");
      expect(generationLoads).toBe(3);

      const staleRead = cache.remember("k", () => Promise.resolve("v-stale"));
      await l1Started;
      expect(generationLoads).toBe(4);
      await cache.invalidate();
      resolveL1?.("gen-1");
      await l2Started;
      expect(generationLoads).toBe(5);

      // Second invalidate completes while L2 is still in flight; R2 populates gen-2 / v-fresh.
      await cache.invalidate();
      await expect(cache.remember("k", () => Promise.resolve("v-fresh"))).resolves.toBe("v-fresh");
      expect(generationLoads).toBe(6);

      // Late L2 must not overwrite gen-2 or evict v-fresh; staleRead retries into gen-2.
      resolveL2?.("gen-1");
      await expect(staleRead).resolves.toBe("v-fresh");
      let reloads = 0;
      await expect(
        cache.remember("k", () => {
          reloads += 1;
          return Promise.resolve("v-should-not-load");
        }),
      ).resolves.toBe("v-fresh");
      expect(reloads).toBe(0);
    } finally {
      if (previous !== undefined) (globalThis as { caches?: unknown }).caches = previous;
    }
  });

  it("loads delivery state in one SQL query using append-only control count and max timestamp", async () => {
    const queries: string[] = [];
    let currentRows: Array<Record<string, unknown>> = [];
    const connection: DatabaseConnection = {
      executeQuery: <R>(compiled: { sql: string }) => {
        queries.push(compiled.sql);
        return Promise.resolve({ rows: currentRows as R[] });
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
    const db = new Kysely({
      dialect: {
        createAdapter: () => new PostgresAdapter(),
        createDriver: () => driver,
        createIntrospector: (kysely) => new PostgresIntrospector(kysely),
        createQueryCompiler: () => new PostgresQueryCompiler(),
      },
    });
    const d1 = new Date("2026-12-20T11:41:44.000Z");
    const iso2 = "2026-12-20T11:42:00.000Z";

    currentRows = [
      { release_id: "rel-1", release_updated_at: d1, control_count: "2", control_updated_at: iso2 },
    ];
    const first = await loadPublicDeliveryState({ db } as never);
    expect(first).toEqual({
      token: `rel-1:${d1.getTime()}|2:${Date.parse(iso2)}`,
      changedAtMs: Date.parse(iso2),
    });
    expect(queries).toHaveLength(1);
    expect(queries[0]).toContain("publication.current_release");
    expect(queries[0]).toContain("publication.delivery_control_events");
    expect(queries[0]).toContain("count(*)");
    expect(queries[0]).toContain("max(occurred_at)");

    // Same millisecond timestamp with an extra appended event changes token via control_count.
    currentRows = [
      { release_id: "rel-1", release_updated_at: d1, control_count: "3", control_updated_at: iso2 },
    ];
    const afterSameMsInsert = await loadPublicDeliveryState({ db } as never);
    expect(afterSameMsInsert.token).toBe(`rel-1:${d1.getTime()}|3:${Date.parse(iso2)}`);
    expect(afterSameMsInsert.token).not.toBe(first.token);

    currentRows = [{ release_id: null, release_updated_at: null, control_count: "0", control_updated_at: null }];
    await expect(loadPublicDeliveryState({ db } as never)).resolves.toEqual({
      token: "none|0:",
      changedAtMs: undefined,
    });

    currentRows = [
      { release_id: "rel-2", release_updated_at: "not-a-date", control_count: "0", control_updated_at: null },
    ];
    await expect(loadPublicDeliveryState({ db } as never)).resolves.toEqual({
      token: "rel-2:not-a-date|0:",
      changedAtMs: undefined,
    });
  });

  it("bounds entries to maxEntries and evicts the least-recently-used key", async () => {
    const cache = new PublicReadCache({ maxEntries: 3 });
    const calls = new Map<string, number>();
    const load = (key: string) => {
      const next = (calls.get(key) ?? 0) + 1;
      calls.set(key, next);
      return Promise.resolve(`${key}:${next}`);
    };

    await cache.remember("snapshot", () => load("snapshot"));
    await cache.remember("panda:a", () => load("panda:a"));
    await cache.remember("panda:b", () => load("panda:b"));
    expect(cache.size).toBe(3);

    // Touch "snapshot" so "panda:a" becomes the least-recently-used entry.
    await expect(cache.remember("snapshot", () => load("snapshot"))).resolves.toBe("snapshot:1");
    expect(calls.get("snapshot")).toBe(1);

    await cache.remember("panda:c", () => load("panda:c"));
    expect(cache.size).toBe(3);

    // "snapshot" and "panda:b" remain cached; "panda:a" was evicted and reloads.
    await expect(cache.remember("snapshot", () => load("snapshot"))).resolves.toBe("snapshot:1");
    await expect(cache.remember("panda:b", () => load("panda:b"))).resolves.toBe("panda:b:1");
    await expect(cache.remember("panda:a", () => load("panda:a"))).resolves.toBe("panda:a:2");
    expect(cache.size).toBe(3);
  });

  it("skips caching keys longer than maxKeyLength", async () => {
    const cache = new PublicReadCache({ maxEntries: 10, maxKeyLength: 16 });
    let calls = 0;
    const longKey = "panda:" + "x".repeat(32);

    await expect(cache.remember(longKey, () => Promise.resolve(++calls))).resolves.toBe(1);
    await expect(cache.remember(longKey, () => Promise.resolve(++calls))).resolves.toBe(2);
    expect(cache.size).toBe(0);
  });

  it("loads again when a loader rejects or retention is declined", async () => {
    const cache = new PublicReadCache({ maxEntries: 10 });
    let attempts = 0;

    await expect(
      cache.remember("flaky", () => {
        attempts += 1;
        return Promise.reject(new Error("boom"));
      }),
    ).rejects.toThrow("boom");

    await expect(
      cache.remember(
        "flaky",
        () => {
          attempts += 1;
          return Promise.resolve("skip");
        },
        () => false,
      ),
    ).resolves.toBe("skip");

    await expect(
      cache.remember("flaky", () => {
        attempts += 1;
        return Promise.resolve("ok");
      }),
    ).resolves.toBe("ok");

    expect(attempts).toBe(3);
    expect(cache.size).toBe(1);
  });
});

describe("CachingPublicReadRepository", () => {
  it("caches positive public reads while not retaining not_found or unavailable results", async () => {
    let lists = 0;
    let foundDetails = 0;
    let missingDetails = 0;
    let foundSummaries = 0;
    let missingSummaries = 0;
    let releases = 0;
    const inner = {
      listPandas: () => {
        lists += 1;
        return Promise.resolve({ kind: "ok", value: { release: RELEASE, items: [] } });
      },
      getPanda: (slug: string) => {
        if (slug === "hua-hua") {
          foundDetails += 1;
          return Promise.resolve({ kind: "ok", value: { release: RELEASE, panda: { canonicalSlug: slug } } });
        }
        missingDetails += 1;
        return Promise.resolve({ kind: "not_found" });
      },
      getPandaSummary: (pandaId: string) => {
        if (pandaId === "panda-1") {
          foundSummaries += 1;
          return Promise.resolve({ kind: "ok", value: { release: RELEASE, panda: { pandaId } } });
        }
        missingSummaries += 1;
        return Promise.resolve({ kind: "not_found" });
      },
      currentRelease: () => {
        releases += 1;
        return Promise.resolve({ kind: "unavailable" });
      },
    } as unknown as PublicReadPort;
    const cache = new PublicReadCache();
    const repository = new CachingPublicReadRepository(inner, cache);

    await repository.listPandas();
    await repository.listPandas();
    await repository.getPanda("hua-hua");
    await repository.getPanda("hua-hua");
    await repository.getPanda("does-not-exist");
    await repository.getPanda("does-not-exist");
    await repository.getPandaSummary("panda-1");
    await repository.getPandaSummary("panda-1");
    await repository.getPandaSummary("missing-panda");
    await repository.getPandaSummary("missing-panda");
    await repository.currentRelease();
    await repository.currentRelease();

    expect(lists).toBe(1);
    expect(foundDetails).toBe(1);
    expect(missingDetails).toBe(2);
    expect(foundSummaries).toBe(1);
    expect(missingSummaries).toBe(2);
    expect(releases).toBe(2);
    expect(cache.size).toBe(3);
  });

  it("does not retain not_found responses across detail lookups", async () => {
    const inner = {
      getPanda: () => Promise.resolve({ kind: "not_found" }),
      getPandaSummary: () => Promise.resolve({ kind: "not_found" }),
      getPlace: () => Promise.resolve({ kind: "not_found" }),
      getInstitution: () => Promise.resolve({ kind: "not_found" }),
      getEvidence: () => Promise.resolve({ kind: "not_found" }),
    } as unknown as PublicReadPort;
    const cache = new PublicReadCache();
    const repository = new CachingPublicReadRepository(inner, cache);

    await repository.getPanda("missing-panda");
    await repository.getPandaSummary("missing-panda");
    await repository.getPlace("missing-place");
    await repository.getInstitution("missing-institution");
    await repository.getEvidence("missing-source");

    expect(cache.size).toBe(0);
  });

  it("delegates corpus source reads directly without pinning the full corpus in isolate memory", async () => {
    let corpusReads = 0;
    const inner = {
      getDeliverableCorpusSources: () => {
        corpusReads += 1;
        return Promise.resolve({ kind: "ok", value: { release: RELEASE, pandas: [], evidence: [] } });
      },
    } as unknown as PublicReadPort;
    const repository = new CachingPublicReadRepository(inner, new PublicReadCache());

    await repository.getDeliverableCorpusSources();
    await repository.getDeliverableCorpusSources();

    expect(corpusReads).toBe(2);
  });

  it("caches corpusVersion across reads, drops it on invalidate, and does not cache unavailable", async () => {
    let calls = 0;
    let available = false;
    const inner = {
      corpusVersion: () => {
        calls += 1;
        return Promise.resolve(
          available
            ? { kind: "ok", value: { release: RELEASE, controlsSha256: `hash-${calls}` } }
            : { kind: "unavailable" },
        );
      },
    } as unknown as PublicReadPort;
    const cache = new PublicReadCache();
    const repository = new CachingPublicReadRepository(inner, cache);

    await expect(repository.corpusVersion()).resolves.toEqual({ kind: "unavailable" });
    available = true;
    await expect(repository.corpusVersion()).resolves.toEqual({
      kind: "ok",
      value: { release: RELEASE, controlsSha256: "hash-2" },
    });
    await expect(repository.corpusVersion()).resolves.toEqual({
      kind: "ok",
      value: { release: RELEASE, controlsSha256: "hash-2" },
    });
    expect(calls).toBe(2);

    await cache.invalidate();
    await expect(repository.corpusVersion()).resolves.toEqual({
      kind: "ok",
      value: { release: RELEASE, controlsSha256: "hash-3" },
    });
    expect(calls).toBe(3);
  });

  it("keeps PublicReadCache bounded across 1500 nonexistent panda probes and 1500 cover UUID probes over HTTP", async () => {
    process.env.APP_ENV = "test";
    process.env.CORS_ALLOW_ORIGINS = "http://localhost:3000";
    delete process.env.DATABASE_URL;
    delete process.env.SUPABASE_URL;

    let coverReads = 0;
    const db = chain((table, many) => {
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "public_read.media") coverReads += 1;
      return many ? [] : undefined;
    });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({ db })
      .compile();

    const app = await configureApplication(
      moduleRef.createNestApplication<NestExpressApplication>(new ExpressAdapter(), {
        bufferLogs: true,
        rawBody: true,
      }),
    );

    try {
      const cache = app.get(PublicReadCache);

      for (let i = 0; i < 1500; i += 1) {
        const res = await injectHttp(app, {
          method: "GET",
          url: `/api/v2/pandas/probe-nonexistent-${String(i).padStart(5, "0")}`,
        });
        expect(res.statusCode).toBe(404);
      }
      const afterNotFoundSize = cache.size;
      expect(afterNotFoundSize).toBe(1);

      for (let i = 0; i < 1500; i += 1) {
        const uuid = `00000000-0000-4000-8000-${i.toString(16).padStart(12, "0")}`;
        const res = await injectHttp(app, {
          method: "GET",
          url: `/api/v2/panda-covers?ids=${uuid}`,
        });
        expect(res.statusCode).toBe(200);
      }
      const finalSize = cache.size;
      expect(finalSize).toBeLessThanOrEqual(cache.maxEntries);
      // The snapshot and one list of all covers, however many different pandas were asked for.
      expect(finalSize).toBe(2);
      expect(coverReads).toBe(1);
    } finally {
      await app.close();
    }
  });
});

describe("PostgresPublicReadRepository snapshot", () => {
  it("resolves the release and takedowns once for every list in the generation", async () => {
    const calls: string[] = [];
    const db = chain((table, many) => {
      calls.push(`${many ? "many" : "one"}:${table}`);
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") return many ? [] : undefined;
      if (table === "public_read.pandas") {
        return [{ panda_id: "panda-1", canonical_slug: "hua-hua", legacy_slugs: [], names: [], facts: [] }];
      }
      if (table === "public_read.places") {
        return [{
          place_id: "place-1",
          institution_id: null,
          slug: "chengdu",
          place_type: "facility",
          name_zh: "成都",
          name_en: "Chengdu",
          country_code: "CN",
          region: null,
          longitude: null,
          latitude: null,
          visit_guide: null,
          legacy_slugs: [],
        }];
      }
      return many ? [] : undefined;
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    await repository.listPandas();
    await repository.listPlaces();

    expect(calls.filter((call) => call.startsWith("one:publication.current_release"))).toHaveLength(1);
    expect(calls.filter((call) => call.includes("delivery_control_events"))).toHaveLength(1);
    expect(calls.filter((call) => call === "many:public_read.pandas")).toHaveLength(1);
    expect(calls.filter((call) => call === "many:public_read.places")).toHaveLength(2);
  });

  it("hides the release when the newest suspension applies", async () => {
    const calls: string[] = [];
    const db = chain((table, many) => {
      calls.push(`${many ? "many" : "one"}:${table}`);
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") {
        return [
          { control_kind: "release_suspension", resource_kind: null, resource_id: null, action: "apply" },
          { control_kind: "release_suspension", resource_kind: null, resource_id: null, action: "lift" },
        ];
      }
      return many ? [] : undefined;
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    await expect(repository.listPandas()).resolves.toEqual({ kind: "unavailable" });
    expect(calls.filter((call) => call === "many:public_read.pandas")).toHaveLength(0);
    expect(calls.filter((call) => call.includes("delivery_control_events"))).toHaveLength(1);
  });

  it("drops a panda whose newest takedown applies and keeps one that was lifted", async () => {
    const db = chain((table, many) => {
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") {
        return [
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "panda-hidden", action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "panda-shown", action: "lift" },
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "panda-shown", action: "apply" },
          { control_kind: "release_suspension", resource_kind: null, resource_id: null, action: "lift" },
        ];
      }
      if (table === "public_read.pandas") {
        return [
          { panda_id: "panda-hidden", canonical_slug: "hidden", legacy_slugs: [], names: [], listing_facts: [] },
          { panda_id: "panda-shown", canonical_slug: "shown", legacy_slugs: [], names: [], listing_facts: [{ fieldKey: "sex" }] },
        ];
      }
      return many ? [] : undefined;
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    await expect(repository.listPandas()).resolves.toEqual({
      kind: "ok",
      value: {
        release: RELEASE,
        items: [{
          pandaId: "panda-shown",
          canonicalSlug: "shown",
          legacySlugs: [],
          names: [],
          facts: [{ fieldKey: "sex" }],
        }],
      },
    });
  });

  it("returns deliverable corpus sources filtered by panda and evidence takedowns", async () => {
    const db = chain((table, many) => {
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") {
        return [
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "panda-hidden", action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "evidence", resource_id: "src-hidden", action: "apply" },
        ];
      }
      if (table === "public_read.pandas") {
        return [
          { panda_id: "panda-hidden", facts: [], evidence_source_ids: ["src-shown"] },
          {
            panda_id: "panda-shown",
            facts: [
              {
                fieldKey: "sex",
                value: "female",
                status: "confirmed",
                lastVerifiedOn: "2026-10-28",
                conclusionVersion: 1,
              },
            ],
            evidence_source_ids: ["src-shown", "src-hidden"],
          },
        ];
      }
      if (table === "public_read.evidence_sources") {
        return [
          {
            source_id: "src-hidden",
            publisher: "Pub",
            title: "Hidden",
            url: "https://example.com/hidden",
            published_on: null,
            last_verified_on: "2026-10-28",
            language_tag: "zh",
            access_state: "public",
            evidence_tier: null,
            public_summary: null,
          },
          {
            source_id: "src-shown",
            publisher: "Pub",
            title: "Shown",
            url: "https://example.com/shown",
            published_on: "2026-10-01",
            last_verified_on: "2026-10-28",
            language_tag: "zh",
            access_state: "public",
            evidence_tier: "primary",
            public_summary: "Summary",
          },
        ];
      }
      return many ? [] : undefined;
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    await expect(repository.getDeliverableCorpusSources()).resolves.toEqual({
      kind: "ok",
      value: {
        release: RELEASE,
        pandas: [
          {
            pandaId: "panda-shown",
            facts: [
              {
                fieldKey: "sex",
                value: "female",
                status: "confirmed",
                lastVerifiedOn: "2026-10-28",
                conclusionVersion: 1,
              },
            ],
            evidenceSourceIds: ["src-shown", "src-hidden"],
          },
        ],
        evidence: [
          {
            sourceId: "src-shown",
            publisher: "Pub",
            title: "Shown",
            url: "https://example.com/shown",
            publishedOn: "2026-10-01",
            lastVerifiedOn: "2026-10-28",
            languageTag: "zh",
            accessState: "public",
            evidenceTier: "primary",
            publicSummary: "Summary",
          },
        ],
      },
    });
  });

  it("returns unavailable for deliverable corpus sources when release suspension applies", async () => {
    const db = chain((table, many) => {
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") {
        return [{ control_kind: "release_suspension", resource_kind: null, resource_id: null, action: "apply" }];
      }
      return many ? [] : undefined;
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    await expect(repository.getDeliverableCorpusSources()).resolves.toEqual({ kind: "unavailable" });
  });

  it("enriches listPandas with currentPlace and hasFullBleedCover while respecting place and media takedowns", async () => {
    const curatedPandaId = "00893b59-81d9-50ff-9156-7e47bcd10036";
    const curatedHash = `a5e1dd9e75722038${"0".repeat(48)}`;
    const db = chain((table, many) => {
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") {
        return [
          { control_kind: "resource_takedown", resource_kind: "place", resource_id: "place-hidden", action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "media", resource_id: "asset-blocked", action: "apply" },
        ];
      }
      if (table === "public_read.pandas") {
        return [
          { panda_id: curatedPandaId, canonical_slug: "curated", legacy_slugs: [], names: [], listing_facts: [] },
          { panda_id: "panda-plain", canonical_slug: "plain", legacy_slugs: [], names: [], listing_facts: [] },
        ];
      }
      if (table === "public_read.residencies") {
        return [
          { panda_id: curatedPandaId, place_id: "place-hidden", residency_type: "primary" },
          { panda_id: curatedPandaId, place_id: "place-secondary", residency_type: "managed_care" },
          { panda_id: curatedPandaId, place_id: "place-primary", residency_type: "primary" },
          { panda_id: "panda-plain", place_id: "place-hidden", residency_type: "primary" },
        ];
      }
      if (table === "public_read.places") {
        return [
          { place_id: "place-hidden", slug: "hidden", place_type: "zoo", name_zh: "隐藏馆", name_en: null, country_code: "CN", region: "成都" },
          { place_id: "place-secondary", slug: "sec", place_type: "zoo", name_zh: "次要馆", name_en: null, country_code: "CN", region: "雅安" },
          { place_id: "place-primary", slug: "pri", place_type: "facility", name_zh: "主馆", name_en: "Primary", country_code: "CN", region: "Chengdu, Sichuan" },
        ];
      }
      if (table === "public_read.media") {
        return [
          { asset_id: "asset-blocked", panda_id: curatedPandaId, content_sha256: "f".repeat(64), creator: null, attribution_text: null },
          { asset_id: "asset-ok", panda_id: curatedPandaId, content_sha256: curatedHash, creator: "Zoo", attribution_text: null },
          { asset_id: "asset-plain", panda_id: "panda-plain", content_sha256: "e".repeat(64), creator: null, attribution_text: null },
        ];
      }
      return many ? [] : undefined;
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    await expect(repository.listPandas()).resolves.toEqual({
      kind: "ok",
      value: {
        release: RELEASE,
        items: [
          {
            pandaId: curatedPandaId,
            canonicalSlug: "curated",
            legacySlugs: [],
            names: [],
            facts: [],
            currentPlace: {
              placeId: "place-primary",
              slug: "pri",
              placeType: "facility",
              nameZh: "主馆",
              nameEn: "Primary",
              countryCode: "CN",
              region: "Chengdu, Sichuan",
            },
            hasFullBleedCover: true,
          },
          {
            pandaId: "panda-plain",
            canonicalSlug: "plain",
            legacySlugs: [],
            names: [],
            facts: [],
          },
        ],
      },
    });
  });

  it("summarizes institution residents, former residents and bornHereCount while filtering takedowns", async () => {
    const residentId = "00893b59-81d9-50ff-9156-7e47bcd10036";
    const curatedHash = `a5e1dd9e75722038${"0".repeat(48)}`;
    const queriedTables: string[] = [];
    const db = chain((table, many) => {
      queriedTables.push(table);
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") {
        return [
          { control_kind: "resource_takedown", resource_kind: "place", resource_id: "place-hidden", action: "apply" },
          { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "panda-hidden", action: "apply" },
        ];
      }
      if (table === "public_read.institutions") {
        return { institution_id: "inst-1", slug: "chengdu", name_zh: "成都基地", name_en: null, country_code: "CN", profile: null };
      }
      if (table === "public_read.places") {
        return [
          {
            place_id: "place-hidden",
            institution_id: "inst-1",
            slug: "hidden-wing",
            place_type: "facility",
            name_zh: "隐藏馆",
            name_en: null,
            country_code: "CN",
            region: "Chengdu",
            longitude: null,
            latitude: null,
            visit_guide: null,
            legacy_slugs: [],
          },
          {
            place_id: "place-open",
            institution_id: "inst-1",
            slug: "sun-nursery",
            place_type: "facility",
            name_zh: "太阳产房",
            name_en: null,
            country_code: "CN",
            region: "Chengdu",
            longitude: null,
            latitude: null,
            visit_guide: null,
            legacy_slugs: [],
          },
        ];
      }
      if (table === "public_read.residencies") {
        return [
          { residency_id: "r1", panda_id: residentId, place_id: "place-open", residency_type: "primary", start_on: "2024-01-01", start_precision: "day", end_on: null },
          { residency_id: "r2", panda_id: "panda-former", place_id: "place-open", residency_type: "managed_care", start_on: "2013-08-23", start_precision: "day", end_on: "2020-05-01" },
          { residency_id: "r3", panda_id: "panda-hidden", place_id: "place-open", residency_type: "primary", start_on: "2020-01-01", start_precision: "day", end_on: null },
        ];
      }
      if (table === "public_read.pandas") {
        return [
          { panda_id: residentId, canonical_slug: "curated", legacy_slugs: [], names: [], listing_facts: [] },
          {
            panda_id: "panda-former",
            canonical_slug: "former-star",
            legacy_slugs: [],
            names: [],
            listing_facts: [{ fieldKey: "birth_date", value: "2013-08-23", status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 }],
          },
        ];
      }
      if (table === "public_read.media") {
        return [{ asset_id: "asset-ok", panda_id: residentId, content_sha256: curatedHash, creator: "Zoo", attribution_text: null }];
      }
      return many ? [] : undefined;
    });
    const repository = new PostgresPublicReadRepository({ db } as never, new PublicReadCache());

    const result = await repository.getInstitution("chengdu");
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.value.places.map((place) => place.placeId)).toEqual(["place-open"]);
    expect(result.value.residents).toEqual([
      {
        pandaId: residentId,
        canonicalSlug: "curated",
        legacySlugs: [],
        names: [],
        facts: [],
        currentPlace: {
          placeId: "place-open",
          slug: "sun-nursery",
          placeType: "facility",
          nameZh: "太阳产房",
          countryCode: "CN",
          region: "Chengdu",
        },
        hasFullBleedCover: true,
      },
    ]);
    expect(result.value.former).toMatchObject([
      {
        panda: { pandaId: "panda-former", canonicalSlug: "former-star" },
        fromYear: 2013,
        toYear: 2020,
        bornHere: true,
      },
    ]);
    expect(result.value.stays).toEqual([
      { pandaId: residentId, placeId: "place-open", startOn: "2024-01-01" },
      { pandaId: "panda-former", placeId: "place-open", startOn: "2013-08-23", endOn: "2020-05-01" },
    ]);
    expect(result.value.bornHereCount).toBe(1);
    expect(queriedTables).toEqual([
      "publication.current_release as current",
      "publication.delivery_control_events",
      "public_read.institutions",
      "public_read.places",
      "public_read.residencies",
      "public_read.pandas",
      "public_read.media",
    ]);
  });

  it("computes corpusVersion from cached snapshot and changes hash on panda, place, and evidence takedowns", async () => {
    let events: { control_kind: string; resource_kind: string | null; resource_id: string | null; action: string }[] = [
      { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "p-2", action: "apply" },
      { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "p-1", action: "apply" },
      { control_kind: "resource_takedown", resource_kind: "media", resource_id: "m-1", action: "apply" },
    ];
    const calls: string[] = [];
    const db = chain((table, many) => {
      calls.push(`${many ? "many" : "one"}:${table}`);
      if (table.startsWith("publication.current_release")) {
        return { release_id: RELEASE.releaseId, version: RELEASE.version, lifecycle_state: "sealed" };
      }
      if (table === "publication.delivery_control_events") return events;
      return many ? [] : undefined;
    });
    const cache = new PublicReadCache();
    const repository = new PostgresPublicReadRepository({ db } as never, cache);

    const first = await repository.corpusVersion();
    const second = await repository.corpusVersion();
    expect(first).toEqual(second);
    expect(first.kind).toBe("ok");
    if (first.kind !== "ok") return;
    expect(first.value.release).toEqual(RELEASE);
    expect(first.value.controlsSha256).toMatch(/^[0-9a-f]{64}$/u);
    expect(calls.filter((call) => call.startsWith("one:publication.current_release"))).toHaveLength(1);

    // Reordering events or changing media takedowns keeps the same corpus controls hash.
    events = [
      { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "p-1", action: "apply" },
      { control_kind: "resource_takedown", resource_kind: "panda", resource_id: "p-2", action: "apply" },
      { control_kind: "resource_takedown", resource_kind: "media", resource_id: "m-99", action: "apply" },
    ];
    await cache.invalidate();
    const sameControls = await repository.corpusVersion();
    expect(sameControls).toEqual(first);

    // Adding a place or evidence takedown changes controlsSha256.
    events = [
      ...events,
      { control_kind: "resource_takedown", resource_kind: "place", resource_id: "pl-1", action: "apply" },
    ];
    await cache.invalidate();
    const afterPlace = await repository.corpusVersion();
    expect(afterPlace.kind).toBe("ok");
    if (afterPlace.kind !== "ok") return;
    expect(afterPlace.value.controlsSha256).not.toBe(first.value.controlsSha256);

    events = [
      ...events,
      { control_kind: "resource_takedown", resource_kind: "evidence", resource_id: "ev-1", action: "apply" },
    ];
    await cache.invalidate();
    const afterEvidence = await repository.corpusVersion();
    expect(afterEvidence.kind).toBe("ok");
    if (afterEvidence.kind !== "ok") return;
    expect(afterEvidence.value.controlsSha256).not.toBe(afterPlace.value.controlsSha256);

    // Suspending the release makes corpusVersion unavailable.
    events = [{ control_kind: "release_suspension", resource_kind: null, resource_id: null, action: "apply" }];
    await cache.invalidate();
    await expect(repository.corpusVersion()).resolves.toEqual({ kind: "unavailable" });
  });
});
