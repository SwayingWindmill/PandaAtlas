import type { components } from "@zhipanda/api-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildFamily, familyOf, familyPageQuery, loadFamily } from "@/features/family/family";
import { loadPandaCovers, saveOfflineCovers } from "@/lib/covers";
import { clearOfflineCache } from "@/lib/offline-cache";
import { queryClient } from "@/lib/query-client";

type Schemas = components["schemas"];
type PandaSummary = Schemas["PublicPandaSummaryDto"];
type PandaDetail = Schemas["PublicPandaDetailDto"];
type LineageSummary = Schemas["PublicLineageSummaryDto"];

const publicApi = vi.hoisted(() => ({ GET: vi.fn() }));
const stored = vi.hoisted(() => new Map<string, string>());

vi.mock("@/lib/api", () => ({
  api: publicApi,
  publicMediaUrl: (objectKey: string) =>
    /^https?:\/\//i.test(objectKey) ? objectKey : `https://www.zhipanda.com/media/${objectKey.replace(/^\/+/, "")}`,
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => stored.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      stored.set(key, value);
    },
    getAllKeys: async () => [...stored.keys()],
    removeMany: async (keys: string[]) => keys.forEach((key) => stored.delete(key)),
  },
}));

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function pandaSummary(id: string, slug: string, nameZh: string, sex?: "male" | "female"): PandaSummary {
  return {
    pandaId: id,
    canonicalSlug: slug,
    legacySlugs: [],
    names: [{ languageTag: "zh-Hans", nameKind: "official", value: nameZh, isPrimary: true }],
    facts: sex
      ? [{ fieldKey: "sex", value: sex, status: "confirmed", lastVerifiedOn: "2026-10-01", conclusionVersion: 1 }]
      : [],
  };
}

function sampleDetail(relatives: PandaSummary[] = []): PandaDetail {
  return {
    release: { releaseId: "rel-1", version: "2026.12.01" },
    panda: pandaSummary("p-focus", "he-hua", "和花", "female"),
    relatives,
    lineage: [],
    residencies: [],
    events: [],
    media: [],
    evidence: [],
  };
}

const sampleMother = pandaSummary("p-mom", "cheng-gong", "成功", "female");
const sampleLineage: LineageSummary[] = [
  {
    assertionId: "a-1",
    childId: "p-focus",
    parentId: "p-mom",
    parentRole: "mother",
    sourceIds: ["src-1"],
  },
];

beforeEach(async () => {
  stored.clear();
  await clearOfflineCache();
  queryClient.clear();
  vi.resetAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  queryClient.clear();
});

describe("loadPandaCovers", () => {
  it("reuses fresh React Query cache entries (including null) without calling the network", async () => {
    queryClient.setQueryData(["public", "panda-cover", "p-focus"], "https://www.zhipanda.com/media/focus.jpg");
    queryClient.setQueryData(["public", "panda-cover", "p-none"], null);

    const result = await loadPandaCovers(["p-focus", "p-none", "p-focus", ""]);

    expect(publicApi.GET).not.toHaveBeenCalled();
    expect(result.get("p-focus")).toBe("https://www.zhipanda.com/media/focus.jpg");
    expect(result.get("p-none")).toBeNull();
    expect(result.size).toBe(2);
  });

  it("fetches only missing or stale IDs in chunks of 50 and populates React Query cache", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T00:00:00Z"));

    queryClient.setQueryData(["public", "panda-cover", "p-stale"], "https://www.zhipanda.com/media/old.jpg");
    vi.advanceTimersByTime(300_001);
    queryClient.setQueryData(["public", "panda-cover", "p-fresh"], "https://www.zhipanda.com/media/fresh.jpg");

    const missingIds = Array.from({ length: 51 }, (_, index) => `p-miss-${index}`);
    publicApi.GET.mockImplementation(async (path: string, options?: { params?: { query?: { ids?: string } } }) => {
      expect(path).toBe("/api/v2/panda-covers");
      const ids = (options?.params?.query?.ids ?? "").split(",").filter(Boolean);
      return {
        data: {
          items: ids.map((id) => ({ pandaId: id, objectKey: `${id}.jpg` })),
        },
      };
    });

    const result = await loadPandaCovers(["p-fresh", "p-stale", ...missingIds]);

    expect(publicApi.GET).toHaveBeenCalledTimes(2);
    const firstChunk = (publicApi.GET.mock.calls[0]?.[1] as { params: { query: { ids: string } } }).params.query.ids.split(",");
    const secondChunk = (publicApi.GET.mock.calls[1]?.[1] as { params: { query: { ids: string } } }).params.query.ids.split(",");
    expect(firstChunk).toHaveLength(50);
    expect(secondChunk).toHaveLength(2);
    expect(firstChunk).toContain("p-stale");
    expect(firstChunk).not.toContain("p-fresh");

    expect(result.get("p-fresh")).toBe("https://www.zhipanda.com/media/fresh.jpg");
    expect(result.get("p-stale")).toBe("https://www.zhipanda.com/media/p-stale.jpg");
    expect(queryClient.getQueryData(["public", "panda-cover", "p-miss-50"])).toBe(
      "https://www.zhipanda.com/media/p-miss-50.jpg",
    );
  });

  it("falls back to offline covers on network error and maps missing IDs to null", async () => {
    await saveOfflineCovers(new Map([["p-focus", "https://www.zhipanda.com/media/offline-focus.jpg"]]));
    publicApi.GET.mockRejectedValueOnce(new Error("offline"));

    const result = await loadPandaCovers(["p-focus", "p-unknown"]);

    expect(result.get("p-focus")).toBe("https://www.zhipanda.com/media/offline-focus.jpg");
    expect(result.get("p-unknown")).toBeNull();
  });
});

describe("buildFamily", () => {
  it("accepts either PublicMediaSummaryDto[] or ReadonlyMap<string, string | null>", () => {
    const detail = sampleDetail([sampleMother]);
    const fromDtos = buildFamily(detail, sampleLineage, [
      {
        assetId: "m-1",
        pandaId: "p-mom",
        objectKey: "mom.jpg",
        contentSha256: "0".repeat(64),
        usageRole: "cover",
        mediaType: "image/jpeg",
        displayOrder: 0,
      },
    ]);
    const fromMap = buildFamily(
      detail,
      sampleLineage,
      new Map([
        ["p-focus", null],
        ["p-mom", "https://www.zhipanda.com/media/mom.jpg"],
      ]),
    );

    expect(fromDtos.mother?.photoUrl).toBe("https://www.zhipanda.com/media/mom.jpg");
    expect(fromMap.mother?.photoUrl).toBe("https://www.zhipanda.com/media/mom.jpg");
    expect(fromMap.focus.photoUrl).toBeNull();
  });
});

describe("family parallel loading", () => {
  it("starts loadLineage and loadPandaCovers concurrently in familyOf", async () => {
    const lineageReq = deferred<{ data: { items: LineageSummary[] } }>();
    const coversReq = deferred<{ data: { items: { pandaId: string; objectKey: string }[] } }>();

    publicApi.GET.mockImplementation((path: string) => {
      if (path === "/api/v2/lineage") return lineageReq.promise;
      if (path === "/api/v2/panda-covers") return coversReq.promise;
      throw new Error(`Unexpected GET ${path}`);
    });

    const pending = familyOf(sampleDetail([sampleMother]));
    await flushMicrotasks();

    expect(publicApi.GET.mock.calls.map((call) => call[0])).toEqual(["/api/v2/panda-covers", "/api/v2/lineage"]);

    lineageReq.resolve({ data: { items: sampleLineage } });
    coversReq.resolve({ data: { items: [{ pandaId: "p-mom", objectKey: "mom.jpg" }] } });

    const family = await pending;
    expect(family.mother?.photoUrl).toBe("https://www.zhipanda.com/media/mom.jpg");
  });

  it("caps cover IDs at 50 when relatives exceed 49 items", async () => {
    const manyRelatives = Array.from({ length: 60 }, (_, index) =>
      pandaSummary(`p-rel-${index}`, `rel-${index}`, `亲属${index}`),
    );
    publicApi.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/lineage") return { data: { items: [] } };
      if (path === "/api/v2/panda-covers") return { data: { items: [] } };
      throw new Error(`Unexpected GET ${path}`);
    });

    await familyOf(sampleDetail(manyRelatives));

    const coverCall = publicApi.GET.mock.calls.find((call) => call[0] === "/api/v2/panda-covers");
    const ids = (coverCall?.[1] as { params: { query: { ids: string } } }).params.query.ids.split(",");
    expect(ids).toHaveLength(50);
    expect(ids[0]).toBe("p-focus");
  });

  it("starts detail, lineage, and panda-index in wave 1 and finishes familyPageQuery in 2 waves", async () => {
    const detailReq = deferred<{ data: PandaDetail }>();
    const lineageReq = deferred<{ data: { items: LineageSummary[] } }>();
    const indexReq = deferred<{ data: { items: PandaSummary[] } }>();
    const coversReq = deferred<{ data: { items: { pandaId: string; objectKey: string }[] } }>();

    const waves: string[][] = [];
    let currentWave: string[] = [];
    const nextWave = () => {
      if (currentWave.length > 0) waves.push(currentWave);
      currentWave = [];
    };

    publicApi.GET.mockImplementation((path: string) => {
      currentWave.push(path);
      if (path === "/api/v2/pandas/{slug}") return detailReq.promise;
      if (path === "/api/v2/lineage") return lineageReq.promise;
      if (path === "/api/v2/pandas") return indexReq.promise;
      if (path === "/api/v2/panda-covers") return coversReq.promise;
      throw new Error(`Unexpected GET ${path}`);
    });

    const pending = queryClient.fetchQuery(familyPageQuery("he-hua"));
    await flushMicrotasks();

    // Wave 1: detail, lineage, and panda-index all start before anything resolves.
    expect(new Set(currentWave)).toEqual(new Set(["/api/v2/pandas/{slug}", "/api/v2/lineage", "/api/v2/pandas"]));
    nextWave();

    // Resolving detail alone must trigger panda-covers immediately without waiting for lineage or panda-index.
    detailReq.resolve({ data: sampleDetail([sampleMother]) });
    await flushMicrotasks();

    expect(currentWave).toEqual(["/api/v2/panda-covers"]);
    nextWave();

    lineageReq.resolve({ data: { items: sampleLineage } });
    indexReq.resolve({ data: { items: [sampleDetail().panda, sampleMother] } });
    coversReq.resolve({ data: { items: [{ pandaId: "p-mom", objectKey: "mom.jpg" }] } });

    const page = await pending;
    nextWave();

    // Cold familyPageQuery completes in 2 waves (down from 3); loadLineageFor makes 0 extra calls.
    expect(waves).toHaveLength(2);
    expect(page.family.mother?.photoUrl).toBe("https://www.zhipanda.com/media/mom.jpg");
    expect(page.lineage.ancestorDepth).toBe(1);
    expect(publicApi.GET).toHaveBeenCalledTimes(4);
  });

  it("skips /api/v2/panda-covers on warm cover cache and finishes loadFamily in 1 wave", async () => {
    queryClient.setQueryData(["public", "panda-cover", "p-focus"], "https://www.zhipanda.com/media/focus.jpg");
    queryClient.setQueryData(["public", "panda-cover", "p-mom"], "https://www.zhipanda.com/media/mom.jpg");

    const detailReq = deferred<{ data: PandaDetail }>();
    const lineageReq = deferred<{ data: { items: LineageSummary[] } }>();

    publicApi.GET.mockImplementation((path: string) => {
      if (path === "/api/v2/pandas/{slug}") return detailReq.promise;
      if (path === "/api/v2/lineage") return lineageReq.promise;
      throw new Error(`Unexpected GET ${path}`);
    });

    const pending = loadFamily("he-hua");
    await flushMicrotasks();

    expect(new Set(publicApi.GET.mock.calls.map((call) => call[0]))).toEqual(
      new Set(["/api/v2/pandas/{slug}", "/api/v2/lineage"]),
    );

    detailReq.resolve({ data: sampleDetail([sampleMother]) });
    lineageReq.resolve({ data: { items: sampleLineage } });

    const family = await pending;
    expect(publicApi.GET).toHaveBeenCalledTimes(2);
    expect(family.focus.photoUrl).toBe("https://www.zhipanda.com/media/focus.jpg");
    expect(family.mother?.photoUrl).toBe("https://www.zhipanda.com/media/mom.jpg");
  });
});
