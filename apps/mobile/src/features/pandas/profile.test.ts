import type { components } from "@zhipanda/api-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadProfile } from "@/features/pandas/profile";
import { saveOfflineCovers } from "@/lib/covers";
import { clearOfflineCache } from "@/lib/offline-cache";
import { queryClient } from "@/lib/query-client";

type Schemas = components["schemas"];
type PandaSummary = Schemas["PublicPandaSummaryDto"];
type PandaDetail = Schemas["PublicPandaDetailDto"];
type PlaceSummary = Schemas["PublicPlaceSummaryDto"];
type InstitutionSummary = Schemas["PublicInstitutionSummaryDto"];
type LineageSummary = Schemas["PublicLineageSummaryDto"];

const publicApi = vi.hoisted(() => ({ GET: vi.fn() }));
const stored = vi.hoisted(() => new Map<string, string>());

vi.mock("@/lib/api", () => ({
  api: publicApi,
  authedApi: { GET: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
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

function pandaSummary(
  id: string,
  slug: string,
  nameZh: string,
  opts: { sex?: "male" | "female"; deceased?: boolean } = {},
): PandaSummary {
  const facts: PandaSummary["facts"] = [];
  if (opts.sex) {
    facts.push({
      fieldKey: "sex",
      value: opts.sex,
      status: "confirmed",
      lastVerifiedOn: "2026-10-01",
      conclusionVersion: 1,
    });
  }
  if (opts.deceased) {
    facts.push({
      fieldKey: "life_status",
      value: "deceased",
      status: "confirmed",
      lastVerifiedOn: "2026-10-01",
      conclusionVersion: 1,
    });
  }
  return {
    pandaId: id,
    canonicalSlug: slug,
    legacySlugs: [],
    names: [{ languageTag: "zh-Hans", nameKind: "official", value: nameZh, isPrimary: true }],
    facts,
  };
}

const sampleMother = pandaSummary("p-mom", "cheng-gong", "成功", { sex: "female" });

function sampleDetail(deceased = false): PandaDetail {
  return {
    release: { releaseId: "rel-1", version: "2026.12.01" },
    panda: pandaSummary("p-focus", "he-hua", "和花", { sex: "female", deceased }),
    relatives: [sampleMother],
    lineage: [],
    residencies: [
      {
        residencyId: "res-1",
        pandaId: "p-focus",
        placeId: "pl-chengdu",
        residencyType: "primary",
        startOn: "2020-07-04",
        startPrecision: "day",
        status: "confirmed",
        sourceIds: ["src-1"],
      },
    ],
    events: [],
    media: [],
    evidence: [],
  };
}

const samplePlaces: PlaceSummary[] = [
  {
    placeId: "pl-chengdu",
    slug: "chengdu-panda-base",
    placeType: "facility",
    nameZh: "成都大熊猫繁育研究基地",
    countryCode: "CN",
    institutionId: "inst-chengdu",
    visitGuide: {
      address: { zh: "四川省成都市成华区熊猫大道1375号" },
      tips: [],
      verifiedOn: "2026-10-01",
      sourceUrls: [],
    },
  },
];

const sampleInstitutions: InstitutionSummary[] = [
  {
    institutionId: "inst-chengdu",
    slug: "chengdu-research-base",
    nameZh: "成都大熊猫繁育研究基地",
    countryCode: "CN",
  },
];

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
  queryClient.clear();
});

describe("loadProfile", () => {
  it("starts detail, places, lineage, and institutions in wave 1 and finishes in 2 waves", async () => {
    const detailReq = deferred<{ data: PandaDetail }>();
    const placesReq = deferred<{ data: { items: PlaceSummary[] } }>();
    const lineageReq = deferred<{ data: { items: LineageSummary[] } }>();
    const institutionsReq = deferred<{ data: { items: InstitutionSummary[] } }>();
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
      if (path === "/api/v2/places") return placesReq.promise;
      if (path === "/api/v2/lineage") return lineageReq.promise;
      if (path === "/api/v2/institutions") return institutionsReq.promise;
      if (path === "/api/v2/panda-covers") return coversReq.promise;
      throw new Error(`Unexpected GET ${path}`);
    });

    const pending = loadProfile("he-hua");
    await flushMicrotasks();

    // Wave 1: all 4 independent requests start before any promise resolves.
    expect(new Set(currentWave)).toEqual(
      new Set(["/api/v2/pandas/{slug}", "/api/v2/places", "/api/v2/lineage", "/api/v2/institutions"]),
    );
    nextWave();

    // Resolving detail triggers panda-covers immediately without waiting for places, lineage, or institutions.
    detailReq.resolve({ data: sampleDetail() });
    await flushMicrotasks();

    expect(currentWave).toEqual(["/api/v2/panda-covers"]);
    nextWave();

    placesReq.resolve({ data: { items: samplePlaces } });
    lineageReq.resolve({ data: { items: sampleLineage } });
    institutionsReq.resolve({ data: { items: sampleInstitutions } });
    coversReq.resolve({ data: { items: [{ pandaId: "p-mom", objectKey: "mom.jpg" }] } });

    const profile = await pending;
    nextWave();

    expect(waves).toHaveLength(2);
    expect(profile.id).toBe("p-focus");
    expect(profile.family?.mother?.photoUrl).toBe("https://www.zhipanda.com/media/mom.jpg");
    expect(profile.visit).toEqual({
      place: "成都大熊猫繁育研究基地",
      address: "四川省成都市成华区熊猫大道1375号",
      institutionSlug: "chengdu-research-base",
    });
  });

  it("skips /api/v2/panda-covers on warm cover cache and finishes in 1 wave", async () => {
    queryClient.setQueryData(["public", "panda-cover", "p-focus"], "https://www.zhipanda.com/media/focus.jpg");
    queryClient.setQueryData(["public", "panda-cover", "p-mom"], "https://www.zhipanda.com/media/mom.jpg");

    publicApi.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/pandas/{slug}") return { data: sampleDetail() };
      if (path === "/api/v2/places") return { data: { items: samplePlaces } };
      if (path === "/api/v2/lineage") return { data: { items: sampleLineage } };
      if (path === "/api/v2/institutions") return { data: { items: sampleInstitutions } };
      throw new Error(`Unexpected GET ${path}`);
    });

    const profile = await loadProfile("he-hua");

    expect(publicApi.GET.mock.calls.map((call) => call[0])).not.toContain("/api/v2/panda-covers");
    expect(publicApi.GET).toHaveBeenCalledTimes(4);
    expect(profile.family?.mother?.photoUrl).toBe("https://www.zhipanda.com/media/mom.jpg");
  });

  it("returns family: null when lineage fails without rejecting the profile", async () => {
    publicApi.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/pandas/{slug}") return { data: sampleDetail() };
      if (path === "/api/v2/places") return { data: { items: samplePlaces } };
      if (path === "/api/v2/lineage") throw new Error("lineage unavailable");
      if (path === "/api/v2/institutions") return { data: { items: sampleInstitutions } };
      if (path === "/api/v2/panda-covers") return { data: { items: [] } };
      throw new Error(`Unexpected GET ${path}`);
    });

    const profile = await loadProfile("he-hua");

    expect(profile.family).toBeNull();
    expect(profile.visit?.institutionSlug).toBe("chengdu-research-base");
  });

  it("returns visit: null when institutions fail or panda is deceased while keeping institutions warm", async () => {
    publicApi.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/pandas/{slug}") return { data: sampleDetail() };
      if (path === "/api/v2/places") return { data: { items: samplePlaces } };
      if (path === "/api/v2/lineage") return { data: { items: sampleLineage } };
      if (path === "/api/v2/institutions") throw new Error("institutions unavailable");
      if (path === "/api/v2/panda-covers") return { data: { items: [] } };
      throw new Error(`Unexpected GET ${path}`);
    });

    const failedInstProfile = await loadProfile("he-hua");
    expect(failedInstProfile.visit).toBeNull();
    expect(failedInstProfile.family?.mother?.id).toBe("p-mom");

    queryClient.clear();
    publicApi.GET.mockReset();
    publicApi.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/pandas/{slug}") return { data: sampleDetail(true) };
      if (path === "/api/v2/places") return { data: { items: samplePlaces } };
      if (path === "/api/v2/lineage") return { data: { items: sampleLineage } };
      if (path === "/api/v2/institutions") return { data: { items: sampleInstitutions } };
      if (path === "/api/v2/panda-covers") return { data: { items: [] } };
      throw new Error(`Unexpected GET ${path}`);
    });

    const deceasedProfile = await loadProfile("he-hua");
    expect(deceasedProfile.deceased).toBe(true);
    expect(deceasedProfile.visit).toBeNull();
    expect(queryClient.getQueryData(["public", "institutions"])).toEqual(sampleInstitutions);
  });

  it("falls back to offline covers or null when /api/v2/panda-covers fails", async () => {
    await saveOfflineCovers(new Map([["p-mom", "https://www.zhipanda.com/media/offline-mom.jpg"]]));

    publicApi.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/pandas/{slug}") return { data: sampleDetail() };
      if (path === "/api/v2/places") return { data: { items: samplePlaces } };
      if (path === "/api/v2/lineage") return { data: { items: sampleLineage } };
      if (path === "/api/v2/institutions") return { data: { items: sampleInstitutions } };
      if (path === "/api/v2/panda-covers") throw new Error("covers unavailable");
      throw new Error(`Unexpected GET ${path}`);
    });

    const profile = await loadProfile("he-hua");

    expect(profile.family?.mother?.photoUrl).toBe("https://www.zhipanda.com/media/offline-mom.jpg");
    expect(profile.family?.focus.photoUrl).toBeNull();
  });
});
