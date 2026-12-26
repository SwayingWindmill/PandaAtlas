import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearOfflineCache,
  flushOfflineCacheWrites,
  offlineCache,
  registerOfflineCacheReset,
} from "./offline-cache";

const stored = vi.hoisted(() => new Map<string, string>());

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

describe("offlineCache", () => {
  beforeEach(() => {
    stored.clear();
  });

  it("removes saved public reads while keeping user settings and offline check-in queue", async () => {
    stored.set("offline:/api/v2/pandas", "[]");
    stored.set("offline:/api/v2/pandas/a-bao", "{}");
    stored.set("offline:pages", '["offline:/api/v2/pandas/a-bao"]');
    stored.set("offline-checkin-queue:v1", '[{"placeId":"p1"}]');
    stored.set("welcome.seen", "1");
    stored.set("appearance", "dark");

    const reset = vi.fn();
    const unregister = registerOfflineCacheReset(reset);
    try {
      expect(await clearOfflineCache()).toBe(3);
      expect(reset).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
    expect([...stored.keys()]).toEqual(["offline-checkin-queue:v1", "welcome.seen", "appearance"]);
  });

  it("reports nothing cleared when nothing was saved", async () => {
    expect(await clearOfflineCache()).toBe(0);
  });

  it("keeps the thirty pages opened last", async () => {
    for (let i = 0; i < 35; i += 1) {
      await offlineCache.onResponse({
        request: new Request(`https://api.zhipanda.com/api/v2/pandas/panda-${i}`),
        response: new Response(JSON.stringify({ slug: `panda-${i}` }), { status: 200 }),
      });
    }
    await flushOfflineCacheWrites();
    const kept = (slug: string) => offlineCache.onError({ request: new Request(`https://api.zhipanda.com/api/v2/pandas/${slug}`) });
    expect(await kept("panda-4")).toBeUndefined();
    expect(await (await kept("panda-34"))?.json()).toEqual({ slug: "panda-34" });
  });
});
