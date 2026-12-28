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
    status: "confirmed",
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

type Answers = Partial<Record<string, () => Promise<unknown>>>;

/** The API with everything published, except what a test answers itself. */
function answer(answers: Answers = {}) {
  publicApi.GET.mockImplementation((path: string, init?: { params?: { path?: { slug?: string } } }) => {
    const own = answers[path];
    if (own) return own();
    if (path === "/api/v2/pandas/{slug}")
      return Promise.resolve(init?.params?.path?.slug === "he-hua" ? { data: sampleDetail() } : { response: { status: 404 } });
    if (path === "/api/v2/places") return Promise.resolve({ data: { items: samplePlaces } });
    if (path === "/api/v2/lineage") return Promise.resolve({ data: { items: sampleLineage } });
    if (path === "/api/v2/institutions") return Promise.resolve({ data: { items: sampleInstitutions } });
    if (path === "/api/v2/panda-covers")
      return Promise.resolve({ data: { items: [{ pandaId: "p-mom", objectKey: "mom.jpg" }] } });
    throw new Error(`Unexpected GET ${path}`);
  });
}

const failed = (what: string) => () => Promise.reject(new Error(`${what} unavailable`));

describe("loadProfile", () => {
  it("asks for the panda, places, lineage and institutions at once, then for covers without waiting for the rest", async () => {
    const detailReq = deferred<{ data: PandaDetail }>();
    const placesReq = deferred<{ data: { items: PlaceSummary[] } }>();
    answer({ "/api/v2/pandas/{slug}": () => detailReq.promise, "/api/v2/places": () => placesReq.promise });
    const asked = () => publicApi.GET.mock.calls.map((call) => call[0] as string);

    const pending = loadProfile("he-hua");
    await flushMicrotasks();
    expect(asked().toSorted()).toEqual(["/api/v2/institutions", "/api/v2/lineage", "/api/v2/pandas/{slug}", "/api/v2/places"]);

    detailReq.resolve({ data: sampleDetail() });
    await flushMicrotasks();
    expect(asked().slice(4)).toEqual(["/api/v2/panda-covers"]);

    placesReq.resolve({ data: { items: samplePlaces } });
    const profile = await pending;
    expect(profile).toMatchObject({
      id: "p-focus",
      name: "和花",
      home: { slug: "chengdu-panda-base", name: "成都大熊猫繁育研究基地" },
      relatives: [{ id: "p-mom", relation: "mother", photo: "https://www.zhipanda.com/media/mom.jpg" }],
      venues: { "chengdu-panda-base": "chengdu-research-base" },
    });
  });

  it("names a parent only the panda's own record knows, and leaves out one that is not published", async () => {
    const detail = sampleDetail();
    detail.relatives = [];
    const own = (fieldKey: string, slug: string) =>
      ({ fieldKey, value: { subject_id: slug }, status: "provisional", lastVerifiedOn: "2026-10-01", conclusionVersion: 1 }) as const;
    detail.panda.facts.push(own("local.mother", "cheng-gong"), own("local.father", "nobody-knows"));
    publicApi.GET.mockReset();
    answer({ "/api/v2/lineage": () => Promise.resolve({ data: { items: [] } }) });
    const everything = publicApi.GET.getMockImplementation()!;
    publicApi.GET.mockImplementation((path: string, init?: { params?: { path?: { slug?: string } } }) => {
      const slug = init?.params?.path?.slug;
      if (slug === "he-hua") return Promise.resolve({ data: detail });
      if (slug === "cheng-gong") return Promise.resolve({ data: { ...sampleDetail(), panda: sampleMother } });
      return everything(path, init);
    });

    const profile = await loadProfile("he-hua");
    expect(profile.relatives).toMatchObject([{ slug: "cheng-gong", relation: "mother", doubt: "provisional" }]);
  });

  it("marks a published parent that no record confirms yet", async () => {
    answer({ "/api/v2/lineage": () => Promise.resolve({ data: { items: sampleLineage.map((link) => ({ ...link, status: "tentative" })) } }) });
    expect((await loadProfile("he-hua")).relatives).toMatchObject([{ id: "p-mom", relation: "mother", doubt: "provisional" }]);
  });

  it("still opens when lineage, institutions and covers fail", async () => {
    await saveOfflineCovers(new Map([["p-mom", { url: "https://www.zhipanda.com/media/offline-mom.jpg", credit: null }]]));
    answer({ "/api/v2/institutions": failed("institutions"), "/api/v2/panda-covers": failed("covers") });
    const profile = await loadProfile("he-hua");
    expect(profile.venues).toEqual({});
    expect(profile.relatives[0]?.photo).toBe("https://www.zhipanda.com/media/offline-mom.jpg");

    queryClient.clear();
    answer({ "/api/v2/lineage": failed("lineage") });
    expect((await loadProfile("he-hua")).relatives).toEqual([]);
  });

  it("gives a panda that has died no home", async () => {
    answer({ "/api/v2/pandas/{slug}": () => Promise.resolve({ data: sampleDetail(true) }) });
    expect(await loadProfile("he-hua")).toMatchObject({ status: "deceased", home: null });
  });
});
