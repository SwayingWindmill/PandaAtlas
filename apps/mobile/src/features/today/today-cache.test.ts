import { QueryObserver, onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadPandaIndex } from "@/features/pandas/pandas";
import { api } from "@/lib/api";
import { flushOfflineCacheWrites } from "@/lib/offline-cache";
import { fetchLifeEvents, fetchLineage, fetchResidencies } from "@/lib/public-data";
import { queryClient } from "@/lib/query-client";

import { followedChangesQueryOptions } from "./followed-changes-data";
import { weekQueryOptions } from "./week-data";

const { asyncStorageMock, stored } = vi.hoisted(() => {
  const map = new Map<string, string>();
  const mock = {
    getItem: vi.fn(async (key: string) => map.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      map.set(key, value);
    }),
    getAllKeys: vi.fn(async () => [...map.keys()]),
    removeMany: vi.fn(async (keys: string[]) => {
      for (const key of keys) map.delete(key);
    }),
  };
  return { asyncStorageMock: mock, stored: map };
});

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: asyncStorageMock,
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
    },
  },
}));

const FIXTURES: Record<string, unknown> = {
  "/api/v2/updates": [
    {
      updateId: "u1",
      updateType: "release_activated",
      releaseId: "r1",
      releaseVersion: "2026.10.26",
      occurredAt: "2026-10-26T00:00:00.000Z",
      publishedAt: "2026-10-26T00:00:00.000Z",
      targets: [{ resourceKind: "panda", resourceId: "cub", changeType: "changed" }],
    },
  ],
  "/api/v2/lineage": {
    items: [{ assertionId: "l1", childId: "cub", parentId: "mom", parentRole: "mother", sourceIds: [] }],
  },
  "/api/v2/residencies": {
    items: [
      {
        residencyId: "home1",
        pandaId: "cub",
        placeId: "place1",
        residencyType: "primary",
        startPrecision: "day",
        status: "confirmed",
        sourceIds: [],
      },
    ],
  },
  "/api/v2/life-events": {
    items: [
      {
        eventId: "e1",
        eventType: "arrival",
        eventStatus: "completed",
        occurredPrecision: "day",
        participantIds: ["cub"],
        sourceIds: [],
      },
    ],
  },
  "/api/v2/pandas": {
    items: [
      {
        pandaId: "cub",
        canonicalSlug: "he-hua",
        legacySlugs: [],
        names: [{ value: "和花", language: "zh", isPrimary: true }],
        facts: [],
        currentPlace: null,
        hasFullBleedCover: false,
      },
    ],
  },
};

function stubPublicFetch(mode: "online" | "offline" = "online") {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    if (mode === "offline") throw new TypeError("Network request failed");
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const { pathname } = new URL(url);
    const payload = FIXTURES[pathname];
    if (!payload) return new Response("Not found", { status: 404 });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
}

describe("Today screen cached public loaders", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-26T10:00:00.000Z"));
    stored.clear();
    queryClient.clear();
    onlineManager.setOnline(true);
    asyncStorageMock.getItem.mockClear();
    asyncStorageMock.setItem.mockClear();
    asyncStorageMock.getAllKeys.mockClear();
    asyncStorageMock.removeMany.mockClear();
  });

  afterEach(async () => {
    await flushOfflineCacheWrites();
    queryClient.clear();
    onlineManager.setOnline(true);
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("reuses cached catalog data across repeated Today loads within 300_000 ms with zero extra network calls or AsyncStorage writes", async () => {
    stubPublicFetch("online");
    const getSpy = vi.spyOn(api, "GET");

    await queryClient.fetchQuery(followedChangesQueryOptions());
    await flushOfflineCacheWrites();

    expect(getSpy).toHaveBeenCalledTimes(5);
    expect(asyncStorageMock.setItem).toHaveBeenCalledTimes(5);

    vi.setSystemTime(new Date("2026-10-26T10:04:59.000Z"));

    await queryClient.fetchQuery(followedChangesQueryOptions());
    await flushOfflineCacheWrites();

    expect(getSpy).toHaveBeenCalledTimes(5);
    expect(asyncStorageMock.setItem).toHaveBeenCalledTimes(5);

    // loadWeek reuses cached residencies, life-events, and panda index, fetching only /api/v2/updates.
    await queryClient.fetchQuery(weekQueryOptions());
    await flushOfflineCacheWrites();

    expect(getSpy).toHaveBeenCalledTimes(6);
    expect(asyncStorageMock.setItem).toHaveBeenCalledTimes(6);

    await queryClient.fetchQuery(weekQueryOptions());
    await flushOfflineCacheWrites();

    expect(getSpy).toHaveBeenCalledTimes(6);
    expect(asyncStorageMock.setItem).toHaveBeenCalledTimes(6);
  });

  it("reduces request and AsyncStorage write counts across mount plus three focus returns", async () => {
    stubPublicFetch("online");
    const getSpy = vi.spyOn(api, "GET");

    // Baseline (before): uncached fetchLineage/fetchResidencies/fetchLifeEvents + staleTime: 0 + focus refetch.
    const loadUncachedFollowedChanges = async () => {
      const [updates, lineage, residencies, events, pandas] = await Promise.all([
        api.GET("/api/v2/updates", { params: { query: { limit: 10 } } }),
        fetchLineage(),
        fetchResidencies(),
        fetchLifeEvents(),
        loadPandaIndex(),
      ]);
      if (!updates.data) throw new Error("Updates unavailable");
      return { updates: updates.data, owners: { lineage, residencies, events }, pandas };
    };
    const baselineOptions = {
      queryKey: ["public", "followed-changes"] as const,
      queryFn: loadUncachedFollowedChanges,
      staleTime: 0,
      networkMode: "always" as const,
    };

    await queryClient.fetchQuery(baselineOptions);
    for (let focusReturn = 0; focusReturn < 3; focusReturn += 1) {
      vi.setSystemTime(new Date(Date.now() + 30_000));
      await queryClient.fetchQuery(baselineOptions);
    }
    await flushOfflineCacheWrites();

    const beforeCounts = {
      apiGetCalls: getSpy.mock.calls.length,
      asyncStorageWrites: asyncStorageMock.setItem.mock.calls.length,
    };

    // After: cached loaders + staleTime: 300_000 + no unconditional focus refetch.
    queryClient.clear();
    stored.clear();
    getSpy.mockClear();
    asyncStorageMock.setItem.mockClear();
    vi.setSystemTime(new Date("2026-10-26T10:00:00.000Z"));

    await queryClient.fetchQuery(followedChangesQueryOptions());
    for (let focusReturn = 0; focusReturn < 3; focusReturn += 1) {
      vi.setSystemTime(new Date(Date.now() + 30_000));
      await queryClient.fetchQuery(followedChangesQueryOptions());
    }
    await flushOfflineCacheWrites();

    const afterCounts = {
      apiGetCalls: getSpy.mock.calls.length,
      asyncStorageWrites: asyncStorageMock.setItem.mock.calls.length,
    };

    console.info(
      `[today-cache] mount + 3 focus returns | before: api.GET=${beforeCounts.apiGetCalls}, AsyncStorage.setItem=${beforeCounts.asyncStorageWrites} | after: api.GET=${afterCounts.apiGetCalls}, AsyncStorage.setItem=${afterCounts.asyncStorageWrites}`,
    );

    expect(beforeCounts).toEqual({ apiGetCalls: 17, asyncStorageWrites: 17 });
    expect(afterCounts).toEqual({ apiGetCalls: 5, asyncStorageWrites: 5 });
  });

  it("refreshes both updates and catalog lists on pull-to-refresh and public invalidation without refetching inactive screens", async () => {
    stubPublicFetch("online");
    const getSpy = vi.spyOn(api, "GET");

    const inactiveFn = vi.fn(async () => "inactive-screen-data");
    await queryClient.fetchQuery({
      queryKey: ["public", "inactive-screen"],
      queryFn: inactiveFn,
      staleTime: 300_000,
      networkMode: "always",
    });
    expect(inactiveFn).toHaveBeenCalledTimes(1);

    const observer = new QueryObserver(queryClient, followedChangesQueryOptions());
    const unsubscribe = observer.subscribe(() => undefined);
    try {
      await queryClient.fetchQuery(followedChangesQueryOptions());
      await flushOfflineCacheWrites();
      expect(getSpy).toHaveBeenCalledTimes(5);
      expect(asyncStorageMock.setItem).toHaveBeenCalledTimes(5);

      // Pull-to-refresh: mark ["public"] stale without refetching inactive screens, then refetch active queries.
      await queryClient.invalidateQueries({ queryKey: ["public"], refetchType: "none" });
      await queryClient.refetchQueries({ type: "active" });
      await flushOfflineCacheWrites();

      expect(getSpy).toHaveBeenCalledTimes(10);
      expect(asyncStorageMock.setItem).toHaveBeenCalledTimes(10);
      expect(inactiveFn).toHaveBeenCalledTimes(1);

      // Direct ["public"] invalidation also refreshes updates and all cached catalog lists.
      await queryClient.invalidateQueries({ queryKey: ["public"] });
      await flushOfflineCacheWrites();

      expect(getSpy).toHaveBeenCalledTimes(15);
      expect(asyncStorageMock.setItem).toHaveBeenCalledTimes(15);
      expect(inactiveFn).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });

  it("keeps offline fallback working via networkMode: always and offlineCache.onError", async () => {
    const fetchSpy = stubPublicFetch("online");

    await queryClient.fetchQuery(followedChangesQueryOptions());
    await flushOfflineCacheWrites();

    fetchSpy.mockRestore();
    stubPublicFetch("offline");
    onlineManager.setOnline(false);

    await queryClient.invalidateQueries({ queryKey: ["public"], refetchType: "none" });
    const offlineSources = await queryClient.fetchQuery(followedChangesQueryOptions());

    expect(offlineSources.updates).toHaveLength(1);
    expect(offlineSources.owners.lineage).toHaveLength(1);
    expect(offlineSources.owners.residencies).toHaveLength(1);
    expect(offlineSources.owners.events).toHaveLength(1);
    expect(offlineSources.pandas.get("cub")?.slug).toBe("he-hua");
  });

  it("reloads only the skewed cached list once when updates reference a resource absent from cache", async () => {
    let residencyFetches = 0;
    let eventFetches = 0;
    let updatesVersion = 1;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const { pathname } = new URL(url);
      if (pathname === "/api/v2/updates") {
        const targets =
          updatesVersion === 1
            ? [{ resourceKind: "panda", resourceId: "cub", changeType: "changed" }]
            : [{ resourceKind: "residency", resourceId: "home2", changeType: "added" }];
        return new Response(
          JSON.stringify([
            {
              updateId: `u${updatesVersion}`,
              updateType: "release_activated",
              releaseId: `r${updatesVersion}`,
              releaseVersion: `2026.10.2${updatesVersion}`,
              occurredAt: "2026-10-26T00:00:00.000Z",
              publishedAt: "2026-10-26T00:00:00.000Z",
              targets,
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (pathname === "/api/v2/residencies") {
        residencyFetches += 1;
        const items =
          residencyFetches === 1
            ? (FIXTURES["/api/v2/residencies"] as { items: unknown[] }).items
            : [
                ...(FIXTURES["/api/v2/residencies"] as { items: unknown[] }).items,
                {
                  residencyId: "home2",
                  pandaId: "cub",
                  placeId: "place1",
                  residencyType: "primary",
                  startPrecision: "day",
                  status: "confirmed",
                  sourceIds: [],
                },
              ];
        return new Response(JSON.stringify({ items }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (pathname === "/api/v2/life-events") {
        eventFetches += 1;
      }
      const payload = FIXTURES[pathname];
      if (!payload) return new Response("Not found", { status: 404 });
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    await queryClient.fetchQuery(followedChangesQueryOptions());
    expect(residencyFetches).toBe(1);
    expect(eventFetches).toBe(1);

    updatesVersion = 2;
    await queryClient.invalidateQueries({ queryKey: ["public", "followed-changes"], refetchType: "none" });
    const next = await queryClient.fetchQuery(followedChangesQueryOptions());

    expect(residencyFetches).toBe(2);
    expect(eventFetches).toBe(1);
    expect(next.owners.residencies.map((item) => item.residencyId)).toContain("home2");
  });
});
