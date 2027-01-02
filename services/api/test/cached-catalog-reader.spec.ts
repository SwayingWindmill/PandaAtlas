import { describe, expect, it } from "vitest";
import {
  ComparisonsController,
  LearningController,
  OverseasStatusController,
  PandaNewsController,
  VenueNewsController,
} from "../src/modules/catalog/http/catalog.controllers.js";
import {
  CachedCatalogReader,
  type JsonCatalogStore,
} from "../src/modules/catalog/infrastructure/cached-catalog-reader.js";
import type { JsonCatalogRow, JsonCatalogTable } from "../src/modules/catalog/infrastructure/postgres-json-catalog.store.js";
import type { NewsPort } from "../src/modules/news/application/news.application.js";
import { ProblemException } from "../src/platform/http/problem.exception.js";

const TEXT = { zh: "黑眼圈", en: "Eye patches" };
const SOURCE = {
  title: { zh: "基地官网", en: "Base website" },
  url: "https://www.panda.org.cn/",
  citedOn: "2026-10-29",
};

function trackedRow(version: string, document: Record<string, unknown>, onValidate?: () => void): JsonCatalogRow {
  const row: JsonCatalogRow = { version, document };
  Object.defineProperty(row, "document", {
    enumerable: true,
    get() {
      onValidate?.();
      return document;
    },
  });
  return row;
}

function learningRow(version = "2026.10.29.1", onValidate?: () => void): JsonCatalogRow {
  return trackedRow(
    version,
    {
      version,
      articles: [],
      terms: [
        {
          slug: "eye-patch",
          status: "published",
          term: TEXT,
          definition: TEXT,
          relatedSlugs: [],
          sources: [SOURCE],
        },
      ],
      faceGuides: [],
      challenges: [],
    },
    onValidate,
  );
}

function comparisonsRow(version = "v1", onValidate?: () => void): JsonCatalogRow {
  return trackedRow(
    version,
    {
      version,
      items: [
        {
          id: "pair-1",
          status: "published",
          title: "双胞胎姐妹",
          dek: "同一天出生，看耳朵和眼斑",
          pandaSlugs: ["p-a", "p-b"],
          updatedAt: "2026-10-02T09:00:00+08:00",
        },
      ],
    },
    onValidate,
  );
}

function overseasRow(version = "v1", onValidate?: () => void): JsonCatalogRow {
  return trackedRow(
    version,
    {
      version,
      items: [
        {
          status: "published",
          pandaSlug: "p-a",
          stage: "abroad",
          institutionSlug: "zoo-a",
          sourceUrl: "https://example.org/notice",
          sourcePublisher: "园方",
          updatedAt: "2026-10-02T09:00:00+08:00",
        },
      ],
    },
    onValidate,
  );
}

function pandaNewsRow(version = "v1", onValidate?: () => void): JsonCatalogRow {
  return trackedRow(
    version,
    {
      version,
      items: [
        {
          id: "return",
          status: "published",
          pandaSlugs: ["p-a"],
          happenedOn: "2026-10-01",
          title: "回国",
          line: "住进隔离圈舍，至少 30 天。",
          ongoing: true,
          count: { label: "回国", since: "2026-10-01", days: 30 },
          photos: [],
          sourceUrl: "https://example.org/return",
          sourcePublisher: "基地",
          publishedOn: "2026-10-02",
          updatedAt: "2026-10-02T09:00:00+08:00",
        },
      ],
    },
    onValidate,
  );
}

function venueNewsRow(version = "v1", onValidate?: () => void): JsonCatalogRow {
  return trackedRow(
    version,
    {
      version,
      items: [
        {
          id: "notice-a-old",
          status: "published",
          institutionSlug: "zoo-a",
          kind: "enclosure",
          headline: "Zoo A old notice",
          pandaSlugs: ["p-a"],
          sourceUrl: "https://example.org/zoo-a-old",
          sourcePublisher: "园方A",
          publishedOn: "2026-10-01",
          updatedAt: "2026-10-01T09:00:00+08:00",
        },
        {
          id: "notice-a-new",
          status: "published",
          institutionSlug: "zoo-a",
          kind: "event",
          headline: "Zoo A new notice",
          pandaSlugs: ["p-a"],
          sourceUrl: "https://example.org/zoo-a-new",
          sourcePublisher: "园方A",
          publishedOn: "2026-10-05",
          updatedAt: "2026-10-05T09:00:00+08:00",
        },
        {
          id: "notice-b",
          status: "published",
          institutionSlug: "zoo-b",
          kind: "schedule",
          headline: "Zoo B notice",
          pandaSlugs: ["p-b"],
          sourceUrl: "https://example.org/zoo-b",
          sourcePublisher: "园方B",
          publishedOn: "2026-10-03",
          updatedAt: "2026-10-03T09:00:00+08:00",
        },
        {
          id: "notice-draft",
          status: "draft",
          institutionSlug: "zoo-a",
          kind: "other",
          headline: "Draft",
          pandaSlugs: [],
          sourceUrl: "https://example.org/draft",
          sourcePublisher: "园方A",
          publishedOn: "2026-10-06",
          updatedAt: "2026-10-06T09:00:00+08:00",
        },
      ],
    },
    onValidate,
  );
}

describe("CachedCatalogReader", () => {
  it("caches repeated loads per table within the TTL and validates once", async () => {
    const dbCalls: Record<JsonCatalogTable, number> = {
      "learning.catalog": 0,
      "panda.news_catalog": 0,
      "place.comparison_catalog": 0,
      "place.overseas_status_catalog": 0,
      "place.venue_news_catalog": 0,
    };
    const validatorCalls: Record<JsonCatalogTable, number> = {
      "learning.catalog": 0,
      "panda.news_catalog": 0,
      "place.comparison_catalog": 0,
      "place.overseas_status_catalog": 0,
      "place.venue_news_catalog": 0,
    };

    const releases: (() => void)[] = [];
    const gate = () =>
      new Promise<void>((resolve) => {
        releases.push(resolve);
      });

    const store: JsonCatalogStore = {
      async current(table) {
        dbCalls[table] += 1;
        await gate();
        if (table === "learning.catalog") return learningRow("v1", () => (validatorCalls[table] += 1));
        if (table === "panda.news_catalog") return pandaNewsRow("v1", () => (validatorCalls[table] += 1));
        if (table === "place.comparison_catalog") return comparisonsRow("v1", () => (validatorCalls[table] += 1));
        if (table === "place.overseas_status_catalog") return overseasRow("v1", () => (validatorCalls[table] += 1));
        return venueNewsRow("v1", () => (validatorCalls[table] += 1));
      },
    };

    let now = 1_000;
    const reader = new CachedCatalogReader(store, { ttlMs: 60_000, now: () => now });

    const learningController = new LearningController(reader);
    const comparisonsController = new ComparisonsController(reader);
    const overseasController = new OverseasStatusController(reader);
    const venueNewsController = new VenueNewsController(reader);
    const pandaNewsController = new PandaNewsController(reader);

    const first = Promise.all([
      learningController.getCatalog(),
      comparisonsController.list(),
      overseasController.list(),
      venueNewsController.list(),
      pandaNewsController.list(),
    ]);

    expect(releases).toHaveLength(5);
    for (const release of releases) release();

    const [l1, c1, o1, v1, p1] = await first;

    // Subsequent warm hits within TTL
    now += 59_999;
    expect(await learningController.getCatalog()).toBe(l1);
    expect(await comparisonsController.list()).toBe(c1);
    expect(await overseasController.list()).toBe(o1);
    expect(await venueNewsController.list()).toBe(v1);
    expect(await pandaNewsController.list()).toBe(p1);

    expect(dbCalls).toEqual({
      "learning.catalog": 1,
      "panda.news_catalog": 1,
      "place.comparison_catalog": 1,
      "place.overseas_status_catalog": 1,
      "place.venue_news_catalog": 1,
    });
    expect(validatorCalls).toEqual({
      "learning.catalog": 1,
      "panda.news_catalog": 1,
      "place.comparison_catalog": 1,
      "place.overseas_status_catalog": 1,
      "place.venue_news_catalog": 1,
    });
  });

  it("never makes a caller wait for another caller's load", async () => {
    let calls = 0;
    const reader = new CachedCatalogReader({
      current: () => {
        calls += 1;
        return calls === 1 ? new Promise<JsonCatalogRow>(() => undefined) : Promise.resolve(learningRow("v2"));
      },
    });
    void reader.learning();

    const answered = await reader.learning();
    expect(await reader.learning()).toBe(answered);
    expect(calls).toBe(2);
  });

  it("reloads and revalidates after the injected clock advances past TTL", async () => {
    let version = "v1";
    let dbCalls = 0;
    let validatorCalls = 0;
    const store: JsonCatalogStore = {
      current() {
        dbCalls += 1;
        return Promise.resolve(learningRow(version, () => (validatorCalls += 1)));
      },
    };

    let now = 10_000;
    const reader = new CachedCatalogReader(store, { ttlMs: 60_000, now: () => now });

    const first = await reader.learning();
    expect(first.version).toBe("v1");
    expect(dbCalls).toBe(1);
    expect(validatorCalls).toBe(1);

    version = "v2";
    now = 69_999;
    expect((await reader.learning()).version).toBe("v1");
    expect(dbCalls).toBe(1);

    now = 70_000;
    const refreshed = await reader.learning();
    expect(refreshed.version).toBe("v2");
    expect(dbCalls).toBe(2);
    expect(validatorCalls).toBe(2);
  });

  it("filters cached venue news by institution in memory, merges live news, and never mutates the cache", async () => {
    let dbCalls = 0;
    const store: JsonCatalogStore = {
      current() {
        dbCalls += 1;
        return Promise.resolve(venueNewsRow("v1"));
      },
    };

    const liveCalls: (string | undefined)[] = [];
    const newsPort = {
      listPublishedOfficialVenueNews(institution?: string) {
        liveCalls.push(institution);
        const liveItems = [
          {
            id: "live-a",
            institutionSlug: "zoo-a",
            kind: "event" as const,
            headline: "Live Zoo A event",
            pandaSlugs: ["p-a"],
            sourceUrl: "https://example.org/live-a",
            sourcePublisher: "官方A",
            publishedOn: "2026-10-04",
            updatedAt: "2026-10-04T12:00:00+08:00",
          },
          {
            id: "live-dup",
            institutionSlug: "zoo-a",
            kind: "event" as const,
            headline: "Duplicate of curated",
            pandaSlugs: ["p-a"],
            sourceUrl: "https://example.org/zoo-a-new",
            sourcePublisher: "官方A",
            publishedOn: "2026-10-05",
            updatedAt: "2026-10-05T12:00:00+08:00",
          },
          {
            id: "live-b",
            institutionSlug: "zoo-b",
            kind: "closure" as const,
            headline: "Live Zoo B closure",
            pandaSlugs: ["p-b"],
            sourceUrl: "https://example.org/live-b",
            sourcePublisher: "官方B",
            publishedOn: "2026-10-06",
            updatedAt: "2026-10-06T12:00:00+08:00",
          },
        ];
        return Promise.resolve(
          institution === undefined ? liveItems : liveItems.filter((item) => item.institutionSlug === institution),
        );
      },
    } as unknown as NewsPort;

    const reader = new CachedCatalogReader(store, { ttlMs: 60_000, now: () => 1_000 });
    const controller = new VenueNewsController(reader, newsPort);

    const zooA = await controller.list("zoo-a");
    const zooB = await controller.list("zoo-b");
    const zooARepeat = await controller.list("zoo-a");
    const all = await controller.list();

    expect(dbCalls).toBe(1);
    expect(liveCalls).toEqual(["zoo-a", "zoo-b", "zoo-a", undefined]);
    expect(zooA.items.map((item) => item.id)).toEqual(["notice-a-new", "live-a", "notice-a-old"]);
    expect(zooARepeat).toEqual(zooA);
    expect(zooB.items.map((item) => item.id)).toEqual(["live-b", "notice-b"]);
    expect(all.items.map((item) => item.id)).toEqual([
      "live-b",
      "notice-a-new",
      "live-a",
      "notice-b",
      "notice-a-old",
    ]);

    // Cached curated projection remains unmutated (only 3 published curated items)
    const cachedCurated = await reader.venueNews();
    expect(cachedCurated.items.map((item) => item.id)).toEqual(["notice-a-new", "notice-b", "notice-a-old"]);
    expect(dbCalls).toBe(1);
  });

  it("never caches invalid JSONB rows, database errors, or null rows", async () => {
    let learningState: "null" | "invalid" | "db-error" | "valid" = "null";
    let learningCalls = 0;
    let comparisonCalls = 0;
    let overseasCalls = 0;
    let venueNewsCalls = 0;

    const store: JsonCatalogStore = {
      current(table) {
        if (table === "learning.catalog") {
          learningCalls += 1;
          if (learningState === "null") return Promise.resolve(null);
          if (learningState === "invalid") {
            return Promise.resolve({ version: "v1", document: { version: "mismatch" } });
          }
          if (learningState === "db-error") {
            return Promise.reject(new Error("connection refused"));
          }
          return Promise.resolve(learningRow("v1"));
        }
        if (table === "place.comparison_catalog") {
          comparisonCalls += 1;
          return Promise.resolve({ version: "v1", document: { version: "wrong", items: [] } });
        }
        if (table === "place.overseas_status_catalog") {
          overseasCalls += 1;
          return Promise.resolve({ version: "v1", document: { version: "wrong", items: [] } });
        }
        venueNewsCalls += 1;
        return Promise.resolve({ version: "v1", document: { version: "wrong", items: [] } });
      },
    };

    const reader = new CachedCatalogReader(store, { ttlMs: 60_000, now: () => 1_000 });
    const learningController = new LearningController(reader);
    const comparisonsController = new ComparisonsController(reader);
    const overseasController = new OverseasStatusController(reader);
    const venueNewsController = new VenueNewsController(reader);

    // Null rows are not cached: newly seeded rows appear immediately
    expect((await learningController.getCatalog()).version).toBe("");
    expect((await learningController.getCatalog()).version).toBe("");
    expect(learningCalls).toBe(2);

    // Invalid rows fail closed with HTTP 503 ProblemException and are not cached
    learningState = "invalid";
    await expect(learningController.getCatalog()).rejects.toMatchObject({
      constructor: ProblemException,
      status: 503,
      code: "learning.unavailable",
    });
    await expect(learningController.getCatalog()).rejects.toMatchObject({
      constructor: ProblemException,
      status: 503,
      code: "learning.unavailable",
    });
    expect(learningCalls).toBe(4);

    // Database errors are not cached
    learningState = "db-error";
    await expect(learningController.getCatalog()).rejects.toThrow("connection refused");
    expect(learningCalls).toBe(5);

    // Once valid, it succeeds and caches
    learningState = "valid";
    expect((await learningController.getCatalog()).version).toBe("v1");
    expect((await learningController.getCatalog()).version).toBe("v1");
    expect(learningCalls).toBe(6);

    // Other three controllers also fail closed with 503 and do not cache invalid rows
    await expect(comparisonsController.list()).rejects.toMatchObject({ status: 503, code: "comparisons.unavailable" });
    await expect(comparisonsController.list()).rejects.toMatchObject({ status: 503, code: "comparisons.unavailable" });
    expect(comparisonCalls).toBe(2);

    await expect(overseasController.list()).rejects.toMatchObject({ status: 503, code: "overseas_status.unavailable" });
    await expect(overseasController.list()).rejects.toMatchObject({ status: 503, code: "overseas_status.unavailable" });
    expect(overseasCalls).toBe(2);

    await expect(venueNewsController.list()).rejects.toMatchObject({ status: 503, code: "venue_news.unavailable" });
    await expect(venueNewsController.list()).rejects.toMatchObject({ status: 503, code: "venue_news.unavailable" });
    expect(venueNewsCalls).toBe(2);
  });

  it("drops cached entries on invalidate() and prevents stale in-flight loads from repopulating", async () => {
    let calls = 0;
    let releaseFirst: () => void = () => undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const store: JsonCatalogStore = {
      async current() {
        calls += 1;
        if (calls === 1) {
          await firstGate;
          return learningRow("v1");
        }
        return learningRow(`v${calls}`);
      },
    };

    const reader = new CachedCatalogReader(store, { ttlMs: 60_000, now: () => 1_000 });

    const pendingFirst = reader.learning();
    reader.invalidate();
    releaseFirst();
    expect((await pendingFirst).version).toBe("v1");

    // Because invalidate() ran while v1 was in flight, v1 was not retained
    expect((await reader.learning()).version).toBe("v2");
    expect((await reader.learning()).version).toBe("v2");
    expect(calls).toBe(2);

    // Explicit invalidate() forces a fresh load on the next request
    reader.invalidate();
    expect((await reader.learning()).version).toBe("v3");
    expect(calls).toBe(3);
  });
});
