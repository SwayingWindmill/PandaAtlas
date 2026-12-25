import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Register lightweight hooks so Node's native TS runner can import Next/Cloudflare server modules directly.
module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier === "server-only"
      || specifier === "cloudflare:workers"
      || specifier === "next/server"
      || specifier === "next/headers"
      || specifier === "@/lib/supabase/server"
    ) {
      return { url: `test-stub:${specifier}`, shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      const base = path.join(WEB_ROOT, specifier.slice(2));
      for (const candidate of [`${base}.ts`, `${base}.tsx`, `${base}.mjs`, path.join(base, "index.ts")]) {
        if (fs.existsSync(candidate)) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "test-stub:server-only") {
      return { format: "module", source: "export {};", shortCircuit: true };
    }
    if (url === "test-stub:cloudflare:workers") {
      return { format: "module", source: "export const env = {};", shortCircuit: true };
    }
    if (url === "test-stub:next/server") {
      return {
        format: "module",
        source: "export class NextResponse extends Response { static json(body, init) { return Response.json(body, init); } }",
        shortCircuit: true,
      };
    }
    if (url === "test-stub:next/headers") {
      return { format: "module", source: "export async function cookies() { return { getAll: () => [] }; }", shortCircuit: true };
    }
    if (url === "test-stub:@/lib/supabase/server") {
      return { format: "module", source: "export async function getVerifiedSupabaseAccessToken() { return null; }", shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { withPublicGetCache } = await import("../../lib/server/cached-public-get.ts");
const { withPublicReadRequest } = await import("../../lib/server/public-read.ts");
const {
  loadV2PandaCovers,
  loadV2PublicAtlasDataset,
  loadV2PublicInstitution,
  loadV2PublicPandaList,
  loadV2PublicPlace,
  loadV2PublicPlaceList,
  v2PandaListEnvelope,
} = await import("../../features/public-content/public-v2.ts");
const { buildInstitutionPageViewModel } = await import("../../features/institutions/institution-page-view-model.ts");
const { buildPlacePageViewModel } = await import("../../features/places/place-page-view-model.ts");
const { buildGamePandas } = await import("../../features/games/game-panda.ts");
const { default: sitemap } = await import("../../app/sitemap.ts");

const RELEASE = {
  releaseId: "00000000-0000-4000-8000-000000000001",
  version: "2026.10.28.1",
};

const IDS = {
  xiLun: "00000000-0000-4000-8000-000000000101",
  meiXiang: "00000000-0000-4000-8000-000000000102",
  riRi: "00000000-0000-4000-8000-000000000103",
  baoLi: "00000000-0000-4000-8000-000000000104",
  atlanta: "00000000-0000-4000-8000-000000000201",
  washington: "00000000-0000-4000-8000-000000000202",
  wolongWild: "00000000-0000-4000-8000-000000000203",
  smithsonian: "00000000-0000-4000-8000-000000000301",
};

function makeNames(zh, en) {
  return [
    { languageTag: "zh-Hans", nameKind: "official", value: zh, isPrimary: true },
    ...(en ? [{ languageTag: "en", nameKind: "official", value: en, isPrimary: true }] : []),
  ];
}

function makeFacts(birthDate, sex, status = "alive") {
  return [
    { fieldKey: "birth_date", value: birthDate, status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
    { fieldKey: "sex", value: sex, status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
    { fieldKey: "life_status", value: status, status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
  ];
}

const PLACES = [
  {
    placeId: IDS.atlanta,
    slug: "zoo-atlanta",
    placeType: "zoo",
    nameZh: "亚特兰大动物园",
    nameEn: "Zoo Atlanta",
    countryCode: "US",
    region: "Atlanta",
  },
  {
    placeId: IDS.washington,
    institutionId: IDS.smithsonian,
    slug: "smithsonian-national-zoo",
    placeType: "facility",
    nameZh: "史密森国家动物园",
    nameEn: "Smithsonian's National Zoo",
    countryCode: "US",
    region: "Washington, DC",
  },
  {
    placeId: IDS.wolongWild,
    slug: "wolong-reserve",
    placeType: "reserve",
    nameZh: "卧龙自然保护区",
    nameEn: "Wolong Nature Reserve",
    countryCode: "CN",
    region: "Sichuan",
  },
];

const INSTITUTIONS = [
  {
    institutionId: IDS.smithsonian,
    slug: "smithsonian-national-zoo",
    nameZh: "史密森尼国家动物园",
    nameEn: "Smithsonian's National Zoo",
    countryCode: "US",
  },
];

const PANDAS = [
  {
    pandaId: IDS.xiLun,
    canonicalSlug: "xi-lun",
    legacySlugs: ["xilun"],
    names: makeNames("喜伦", "Xi Lun"),
    facts: makeFacts("2016-09-03", "female"),
    currentPlace: {
      placeId: IDS.atlanta,
      slug: "zoo-atlanta",
      placeType: "zoo",
      nameZh: "亚特兰大动物园",
      nameEn: "Zoo Atlanta",
      countryCode: "US",
      region: "Atlanta",
    },
  },
  {
    pandaId: IDS.meiXiang,
    canonicalSlug: "mei-xiang",
    legacySlugs: ["meixiang"],
    names: makeNames("美香", "Mei Xiang"),
    facts: makeFacts("1998-07-22", "female"),
  },
  {
    pandaId: IDS.riRi,
    canonicalSlug: "ri-ri",
    legacySlugs: [],
    names: makeNames("力力", "Ri Ri"),
    facts: makeFacts("2005-08-16", "male"),
    currentPlace: {
      placeId: IDS.wolongWild,
      slug: "wolong-reserve",
      placeType: "reserve",
      nameZh: "卧龙自然保护区",
      nameEn: "Wolong Nature Reserve",
      countryCode: "CN",
      region: "Sichuan",
    },
  },
  {
    pandaId: IDS.baoLi,
    canonicalSlug: "bao-li",
    legacySlugs: [],
    names: makeNames("宝力", "Bao Li"),
    facts: makeFacts("2021-08-04", "male"),
    currentPlace: {
      placeId: IDS.washington,
      slug: "smithsonian-national-zoo",
      placeType: "facility",
      nameZh: "史密森国家动物园",
      nameEn: "Smithsonian's National Zoo",
      countryCode: "US",
      region: "Washington, DC",
    },
  },
];

const RESIDENCIES = [
  {
    residencyId: "res-1",
    pandaId: IDS.xiLun,
    placeId: IDS.atlanta,
    residencyType: "managed_care",
    startOn: "2016-09-03",
    startPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
  {
    residencyId: "res-2a",
    pandaId: IDS.meiXiang,
    placeId: IDS.washington,
    residencyType: "managed_care",
    startOn: "2000-12-06",
    startPrecision: "day",
    endOn: "2005-01-01",
    endPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
  {
    residencyId: "res-2b",
    pandaId: IDS.meiXiang,
    placeId: IDS.washington,
    residencyType: "managed_care",
    startOn: "2008-01-01",
    startPrecision: "day",
    endOn: "2023-11-08",
    endPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
  {
    residencyId: "res-3",
    pandaId: IDS.riRi,
    placeId: IDS.wolongWild,
    residencyType: "wild",
    startOn: "2011-02-21",
    startPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
  {
    residencyId: "res-4",
    pandaId: IDS.baoLi,
    placeId: IDS.washington,
    residencyType: "managed_care",
    startOn: "2024-10-15",
    startPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
];

const LIFE_EVENTS = [
  {
    eventId: "ev-1",
    eventType: "arrival",
    eventStatus: "completed",
    occurredOn: "2011-02-21",
    occurredPrecision: "day",
    toPlaceId: IDS.wolongWild,
    participantIds: [IDS.riRi],
    sourceIds: [],
  },
  {
    eventId: "ev-2",
    eventType: "arrival",
    eventStatus: "completed",
    occurredOn: "2024-10-15",
    occurredPrecision: "day",
    toPlaceId: IDS.washington,
    participantIds: [IDS.baoLi],
    sourceIds: [],
  },
];

const LINEAGE = [
  {
    assertionId: "lin-1",
    childId: IDS.baoLi,
    parentId: IDS.meiXiang,
    parentRole: "mother",
    sourceIds: [],
  },
];

const SMITHSONIAN_DETAIL = {
  release: RELEASE,
  institution: INSTITUTIONS[0],
  places: [PLACES[1]],
  residents: [PANDAS[3]],
  former: [{ panda: PANDAS[1], fromYear: 2000, toYear: 2023, bornHere: false }],
  stays: [
    { pandaId: IDS.meiXiang, placeId: IDS.washington, startOn: "2000-12-06", endOn: "2005-01-01" },
    { pandaId: IDS.meiXiang, placeId: IDS.washington, startOn: "2008-01-01", endOn: "2023-11-08" },
    { pandaId: IDS.baoLi, placeId: IDS.washington, startOn: "2024-10-15" },
  ],
  bornHereCount: 0,
};

const LEARNING_CATALOG = {
  version: "2026.10.29.1",
  articles: [
    {
      slug: "black-eye-patches",
      category: "外形与识别",
      title: { zh: "黑眼圈", en: "Eye patches" },
      dek: { zh: "导语", en: "Dek" },
      pullQuote: { zh: "", en: "" },
      body: { sections: [] },
      keyFacts: [],
      images: [{ role: "hero", type: "existing", pandaSlug: "xi-lun", asset: "", credit: "", caption: { zh: "", en: "" } }],
      references: [],
      relatedArticles: [],
    },
  ],
  terms: [],
  faceGuides: [],
  challenges: [],
  monthThemes: [],
};

const FIXTURE_PAYLOADS = new Map([
  ["/api/v2/pandas", JSON.stringify({ release: RELEASE, items: PANDAS })],
  ["/api/v2/places", JSON.stringify({ release: RELEASE, items: PLACES })],
  ["/api/v2/residencies", JSON.stringify({ release: RELEASE, items: RESIDENCIES })],
  ["/api/v2/life-events", JSON.stringify({ release: RELEASE, items: LIFE_EVENTS })],
  ["/api/v2/lineage", JSON.stringify({ release: RELEASE, items: LINEAGE })],
  ["/api/v2/institutions", JSON.stringify({ release: RELEASE, items: INSTITUTIONS })],
  ["/api/v2/institutions/smithsonian-national-zoo", JSON.stringify(SMITHSONIAN_DETAIL)],
  ["/api/v2/learning", JSON.stringify(LEARNING_CATALOG)],
]);

async function withMockedV2Fetch(run) {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let bytes = 0;
  globalThis.fetch = async (input) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const pathname = new URL(rawUrl).pathname;
    calls.push(pathname);
    const body = FIXTURE_PAYLOADS.get(pathname);
    if (body === undefined) {
      return new Response(JSON.stringify({ status: 404 }), {
        status: 404,
        headers: { "content-type": "application/json" },
      });
    }
    bytes += Buffer.byteLength(body, "utf8");
    return new Response(body, {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const result = await withPublicReadRequest(() => withPublicGetCache(run));
    return { result, calls, bytes };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("lightweight loaders fetch only their scoped V2 endpoints", async () => {
  const pandaListRun = await withMockedV2Fetch(() => loadV2PublicPandaList());
  assert.deepEqual(pandaListRun.calls, ["/api/v2/pandas"]);
  assert.equal(pandaListRun.result.pandas.length, PANDAS.length);
  assert.deepEqual(pandaListRun.result.pandas[0].legacy_slugs, ["xilun"]);
  assert.equal(pandaListRun.result.pandas[0].current_place?.region, "Atlanta");

  const placeListRun = await withMockedV2Fetch(() => loadV2PublicPlaceList());
  assert.deepEqual(placeListRun.calls, ["/api/v2/places"]);
  assert.equal(placeListRun.result.places.length, PLACES.length);

  const institutionRun = await withMockedV2Fetch(() => loadV2PublicInstitution("smithsonian-national-zoo", "en"));
  assert.deepEqual(institutionRun.calls, ["/api/v2/institutions/smithsonian-national-zoo"]);
  assert.ok(institutionRun.result);

  const placeRun = await withMockedV2Fetch(() => loadV2PublicPlace("wolong-reserve", "en"));
  assert.deepEqual([...placeRun.calls].sort(), [
    "/api/v2/life-events",
    "/api/v2/pandas",
    "/api/v2/places",
    "/api/v2/residencies",
  ]);
  assert.equal(placeRun.calls.includes("/api/v2/lineage"), false);
  assert.deepEqual(placeRun.result?.data.pandas.map((panda) => panda.slug), ["ri-ri"]);
});

test("covers are read for at most 50 pandas at a time and come back together", async () => {
  const ids = Array.from({ length: 120 }, (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`);
  const originalFetch = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (input) => {
    const wanted = new URL(typeof input === "string" ? input : input.url ?? input).searchParams.get("ids").split(",");
    asked.push(wanted.length);
    const items = wanted.map((pandaId) => ({ assetId: `cover-${pandaId}`, pandaId, usageRole: "cover", displayOrder: 0, objectKey: `/media/${pandaId}.webp`, mediaType: "image/webp" }));
    return Response.json({ release: RELEASE, items });
  };
  try {
    const covers = await withPublicReadRequest(() => withPublicGetCache(() => loadV2PandaCovers([...ids, ids[0]])));
    assert.deepEqual(asked.sort((left, right) => right - left), [50, 50, 20]);
    assert.deepEqual([...covers.keys()].sort(), ids);
    assert.equal(covers.get(ids[70]).id, `cover-${ids[70]}`);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("lightweight loaders produce identical view models and envelopes for zh and en", async () => {
  for (const locale of ["zh", "en"]) {
    const { result: atlas } = await withMockedV2Fetch(() => loadV2PublicAtlasDataset(locale));
    const { result: pandaList } = await withMockedV2Fetch(() => loadV2PublicPandaList());
    const { result: institution } = await withMockedV2Fetch(() => loadV2PublicInstitution("smithsonian-national-zoo", locale));
    const { result: place } = await withMockedV2Fetch(() => loadV2PublicPlace("wolong-reserve", locale));

    const envelope = v2PandaListEnvelope(pandaList, locale);
    assert.deepEqual(envelope.release, atlas.release);
    assert.deepEqual(envelope.delivery, atlas.delivery);
    assert.deepEqual(envelope.locale, atlas.locale);
    assert.equal(envelope.coverage.state, "complete");

    assert.deepEqual(
      buildGamePandas(pandaList.pandas, locale),
      buildGamePandas(atlas.data.pandas, locale),
    );

    const fullInstitutionPandas = atlas.data.pandas.filter((panda) =>
      panda.residencies.some((residency) => residency.facility_id === IDS.washington),
    );
    assert.deepEqual(
      buildInstitutionPageViewModel(institution.data, locale),
      buildInstitutionPageViewModel(
        { institution: INSTITUTIONS[0], places: [PLACES[1]], pandas: fullInstitutionPandas },
        locale,
      ),
    );

    const placeView = buildPlacePageViewModel(place, locale);
    assert.deepEqual(placeView.currentPandas.map((item) => item.id), [IDS.riRi]);
    assert.deepEqual(placeView.historicalPandas, []);
    assert.equal(placeView.migrations.length, 1);
  }
});

test("sitemap calls /api/v2/pandas once across zh and en and skips residencies, life-events, and lineage", async () => {
  const run = await withMockedV2Fetch(() => sitemap());
  const forbidden = new Set(["/api/v2/residencies", "/api/v2/life-events", "/api/v2/lineage"]);
  for (const url of run.calls) {
    assert.equal(forbidden.has(url), false, `sitemap unexpectedly called ${url}`);
  }
  assert.equal(run.calls.filter((url) => url === "/api/v2/pandas").length, 1);
  assert.ok(run.result.some((entry) => entry.url.endsWith("/zh/pandas/xi-lun")));
  assert.ok(run.result.some((entry) => entry.url.endsWith("/en/pandas/xi-lun")));
});

test("regression guard: lightweight routes do not import loadV2PublicAtlasDataset or loadCore", () => {
  const lightweightRoutes = [
    "app/[locale]/games/random/page.tsx",
    "app/[locale]/me/feed/page.tsx",
    "app/[locale]/games/daily/page.tsx",
    "app/[locale]/learn/articles/[slug]/page.tsx",
    "app/[locale]/me/memories/page.tsx",
    "app/[locale]/me/page.tsx",
    "app/api/panda-faces/route.ts",
    "app/[locale]/me/collections/page.tsx",
    "app/sitemap.ts",
  ];
  for (const relativePath of lightweightRoutes) {
    const source = fs.readFileSync(path.join(WEB_ROOT, relativePath), "utf8");
    assert.equal(
      source.includes("loadV2PublicAtlasDataset"),
      false,
      `${relativePath} must not use loadV2PublicAtlasDataset`,
    );
    assert.equal(
      source.includes("loadCore"),
      false,
      `${relativePath} must not call loadCore`,
    );
  }
});

test("benchmark instrumentation: before vs after upstream call counts and payload bytes per route", async () => {
  const baselineAtlas = await withMockedV2Fetch(() => loadV2PublicAtlasDataset("zh"));
  const baselineInstitution = await withMockedV2Fetch(async () => {
    await Promise.all([
      loadV2PublicAtlasDataset("zh"),
      loadV2PublicInstitution("smithsonian-national-zoo", "zh"),
    ]);
  });
  const baselineSitemap = await withMockedV2Fetch(async () => {
    await Promise.all([
      fetch("http://localhost:3001/api/v2/institutions"),
      fetch("http://localhost:3001/api/v2/places"),
      fetch("http://localhost:3001/api/v2/learning"),
      loadV2PublicAtlasDataset("zh"),
    ]);
  });

  const afterSinglePandaList = await withMockedV2Fetch(() => loadV2PublicPandaList());
  const afterMemories = await withMockedV2Fetch(() => Promise.all([loadV2PublicPandaList(), loadV2PublicPlaceList()]));
  const afterInstitution = await withMockedV2Fetch(() => loadV2PublicInstitution("smithsonian-national-zoo", "zh"));
  const afterPlace = await withMockedV2Fetch(() => loadV2PublicPlace("wolong-reserve", "zh"));
  const afterSitemap = await withMockedV2Fetch(() => sitemap());

  const rows = [
    { route: "/games/random", before: baselineAtlas, after: afterSinglePandaList, expectedCalls: 1 },
    { route: "/me/feed", before: baselineAtlas, after: afterSinglePandaList, expectedCalls: 1 },
    { route: "/me", before: baselineAtlas, after: afterSinglePandaList, expectedCalls: 1 },
    { route: "/me/memories", before: baselineAtlas, after: afterMemories, expectedCalls: 2 },
    { route: "/games/daily", before: baselineAtlas, after: afterSinglePandaList, expectedCalls: 1 },
    { route: "/learn/articles/[slug]", before: baselineAtlas, after: afterSinglePandaList, expectedCalls: 1 },
    { route: "/institutions/[slug]", before: baselineInstitution, after: afterInstitution, expectedCalls: 1 },
    { route: "/places/[slug]", before: baselineAtlas, after: afterPlace, expectedCalls: 4 },
    { route: "sitemap.ts", before: baselineSitemap, after: afterSitemap, expectedCalls: 4 },
  ];

  for (const row of rows) {
    assert.equal(row.after.calls.length, row.expectedCalls, `${row.route} call count mismatch`);
    assert.ok(row.after.calls.length < row.before.calls.length, `${row.route} should reduce call count`);
    assert.ok(row.after.bytes < row.before.bytes, `${row.route} should reduce transferred payload bytes`);
  }

  console.log(
    JSON.stringify(
      rows.map((row) => ({
        route: row.route,
        beforeCalls: row.before.calls.length,
        afterCalls: row.after.calls.length,
        beforeBytes: row.before.bytes,
        afterBytes: row.after.bytes,
      })),
      null,
      2,
    ),
  );
});

test("loadV2PublicPlace classifies pandas with concurrent open residencies using global current_place", async () => {
  const originalFetch = globalThis.fetch;
  const dualResidencies = [
    {
      residencyId: "res-dual-newer",
      pandaId: IDS.baoLi,
      placeId: IDS.atlanta,
      residencyType: "managed_care",
      startOn: "2025-01-01",
      startPrecision: "day",
      status: "confirmed",
      sourceIds: [],
    },
    {
      residencyId: "res-dual-older",
      pandaId: IDS.baoLi,
      placeId: IDS.washington,
      residencyType: "managed_care",
      startOn: "2024-10-15",
      startPrecision: "day",
      status: "confirmed",
      sourceIds: [],
    },
  ];
  const payloads = new Map([
    ...FIXTURE_PAYLOADS,
    ["/api/v2/residencies", JSON.stringify({ release: RELEASE, items: [...RESIDENCIES.filter((r) => r.residencyId !== "res-4"), ...dualResidencies] })],
  ]);
  globalThis.fetch = async (input) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const body = payloads.get(new URL(rawUrl).pathname);
    if (body === undefined) return new Response("{}", { status: 404, headers: { "content-type": "application/json" } });
    return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const placeEnv = await withPublicReadRequest(() => withPublicGetCache(() => loadV2PublicPlace("smithsonian-national-zoo", "en")));
    assert.ok(placeEnv);
    const baoLi = placeEnv.data.pandas.find((panda) => panda.slug === "bao-li");
    assert.ok(baoLi);
    assert.equal(baoLi.current_place?.facility_id, IDS.atlanta);
    const vm = buildPlacePageViewModel(placeEnv, "en");
    assert.equal(vm.currentPandas.some((link) => link.href.endsWith("/bao-li")), false);
    assert.equal(vm.historicalPandas.some((link) => link.href.endsWith("/bao-li")), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
