import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { queryClient } from "@/lib/query-client";

import { readAllGuestData, recordGuestVisit } from "./guest-store";
import { syncGuestToAccount } from "./guest-sync";

const storage = vi.hoisted(() => new Map<string, string>());
const api = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
}));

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
vi.mock("@/lib/api", () => ({ authedApi: api }));

beforeEach(() => {
  storage.clear();
  queryClient.clear();
  vi.resetAllMocks();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("syncGuestToAccount", () => {
  it("skips network requests when guest storage is empty", async () => {
    await syncGuestToAccount("acc-1");
    expect(api.GET).not.toHaveBeenCalled();
    expect(api.POST).not.toHaveBeenCalled();
    expect(api.PUT).not.toHaveBeenCalled();
  });

  it("deduplicates visits by place, date, and note so noted visits are not dropped", async () => {
    await recordGuestVisit("place-1", "2026-11-23");
    await recordGuestVisit("place-1", "2026-11-23", "带娃再逛一次");
    await recordGuestVisit("place-2", "2026-11-24", "同一天同一备注");

    api.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/me/checkins") {
        return {
          response: { ok: true },
          data: {
            items: [
              { checkinId: "c1", placeId: "place-1", visitedOn: "2026-11-23", note: null },
              { checkinId: "c2", placeId: "place-2", visitedOn: "2026-11-24", note: "同一天同一备注" },
            ],
          },
        };
      }
      return { response: { ok: true }, data: { items: [] } };
    });
    api.POST.mockResolvedValue({ response: { ok: true }, data: {} });

    await syncGuestToAccount("acc-1");

    expect(api.POST).toHaveBeenCalledTimes(1);
    expect(api.POST).toHaveBeenCalledWith("/api/v2/me/checkins", {
      body: { placeId: "place-1", visitedOn: "2026-11-23", note: "带娃再逛一次" },
    });
    expect((await readAllGuestData()).visits).toEqual([]);
  });

  it("uploads same-day guest visit note update cleanly via idempotent check-in endpoint", async () => {
    await recordGuestVisit("place-1", "2026-11-23", "下午补记");

    api.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v2/me/checkins") {
        return {
          response: { ok: true },
          data: {
            items: [{ checkinId: "c1", placeId: "place-1", visitedOn: "2026-11-23", note: null }],
          },
        };
      }
      return { response: { ok: true }, data: { items: [] } };
    });
    api.POST.mockResolvedValue({ response: { ok: true }, data: { checkinId: "c1", note: "下午补记" } });

    await syncGuestToAccount("acc-1");

    expect(api.POST).toHaveBeenCalledWith("/api/v2/me/checkins", {
      body: { placeId: "place-1", visitedOn: "2026-11-23", note: "下午补记" },
    });
    expect((await readAllGuestData()).visits).toEqual([]);
  });
});
