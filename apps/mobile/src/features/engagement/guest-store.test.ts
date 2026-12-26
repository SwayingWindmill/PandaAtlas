import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { queryClient } from "@/lib/query-client";

import { GUEST_STORAGE_KEYS, guestFavoritesQueryKey, guestSeenEntriesQueryOptions, loadGuestFavorites, loadGuestFollowedVenues, loadGuestSeen, loadGuestVisits, markGuestSeen, readAllGuestData, recordGuestVisit, removeGuestVisit, setGuestFollowing, setGuestFollowingVenue, setGuestSeen } from "./guest-store";

const storage = vi.hoisted(() => new Map<string, string>());

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      storage.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      storage.delete(key);
    }),
  },
}));
vi.mock("@/lib/api", () => ({ authedApi: {} }));

beforeEach(() => {
  storage.clear();
  queryClient.clear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("guest-store", () => {
  it("uses zhipanda:guest: prefix rather than offline: so cache clears never wipe local records", () => {
    for (const key of Object.values(GUEST_STORAGE_KEYS)) {
      expect(key.startsWith("zhipanda:guest:")).toBe(true);
      expect(key.startsWith("offline:")).toBe(false);
    }
  });

  it("handles favorites, venues, and seen records cleanly", async () => {
    await setGuestFollowing("he-hua", true);
    await setGuestFollowing("meng-lan", true);
    await setGuestFollowing("he-hua", false);
    expect(await loadGuestFavorites()).toEqual(["meng-lan"]);
    expect(queryClient.getQueryData(guestFavoritesQueryKey)).toEqual(["meng-lan"]);

    await setGuestFollowingVenue("chengdu-research-base", true);
    await setGuestFollowingVenue("beijing-zoo", true);
    await setGuestFollowingVenue("chengdu-research-base", false);
    expect(await loadGuestFollowedVenues()).toEqual(["beijing-zoo"]);

    await setGuestSeen("meng-lan", "2026-11-23");
    const seen = await loadGuestSeen();
    expect(seen["meng-lan"]?.seenOn).toBe("2026-11-23");
    expect(seen["meng-lan"]?.placeId).toBeNull();

    await markGuestSeen("he-hua", "2026-11-24", "chengdu-moon");
    const entries = await queryClient.fetchQuery(guestSeenEntriesQueryOptions());
    expect(entries).toEqual([
      { pandaId: "he-hua", seenOn: "2026-11-24", placeId: "chengdu-moon", note: null },
      { pandaId: "meng-lan", seenOn: "2026-11-23", placeId: null, note: null },
    ]);

    await setGuestSeen("meng-lan", null);
    await setGuestSeen("he-hua", null);
    expect(await loadGuestSeen()).toEqual({});
    expect(await queryClient.fetchQuery(guestSeenEntriesQueryOptions())).toEqual([]);
  });

  it("handles visits CRUD, notes, and sorts newest date first", async () => {
    const older = await recordGuestVisit("place-a", "2026-10-01", "   ");
    const newer = await recordGuestVisit("place-b", "2026-11-20", "  吃竹子中  ");
    expect(older.checkinId.startsWith("local-visit-")).toBe(true);
    expect(older.note).toBeNull();
    expect(newer.note).toBe("吃竹子中");

    const list = await loadGuestVisits();
    expect(list.map((item) => item.checkinId)).toEqual([newer.checkinId, older.checkinId]);
    expect(list.map((item) => item.note)).toEqual(["吃竹子中", null]);

    await removeGuestVisit(older.checkinId);
    expect((await loadGuestVisits()).map((item) => item.checkinId)).toEqual([newer.checkinId]);
  });

  it("recovers safely from corrupted storage payloads", async () => {
    for (const key of Object.values(GUEST_STORAGE_KEYS)) {
      storage.set(key, "{not valid json");
    }
    expect(await readAllGuestData()).toEqual({
      followedPandas: [],
      seenPandas: {},
      followedVenues: [],
      visits: [],
      collections: [],
      games: [],
    });
  });
});
