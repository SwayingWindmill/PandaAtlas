import AsyncStorage from "@react-native-async-storage/async-storage";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { api, publicMediaUrl } from "@/lib/api";
import { OFFLINE_COVERS_KEY, registerOfflineCacheReset } from "@/lib/offline-cache";
import { queryClient } from "@/lib/query-client";

// The endpoint's limit for one request.
const BATCH = 50;
const COVER_STALE_TIME = 300_000;
const MAX_CACHED_COVERS = 800;

/** A cover as it is kept on the phone, with who took it; no url where the panda has none. */
export interface KeptCover {
  url: string | null;
  credit: string | null;
}

const isKept = (value: unknown): value is KeptCover => {
  if (typeof value !== "object" || value === null || !("url" in value) || !("credit" in value)) return false;
  return [value.url, value.credit].every((part) => typeof part === "string" || part === null);
};

let coverEpoch = 0;
let hydratedCovers: Map<string, KeptCover> | null = null;
let hydratePromise: Promise<Map<string, KeptCover>> | null = null;
let saveChain: Promise<void> = Promise.resolve();

registerOfflineCacheReset(() => {
  coverEpoch += 1;
  hydratedCovers = null;
  hydratePromise = null;
});

async function loadCoverStore(): Promise<Map<string, KeptCover>> {
  if (hydratedCovers) return hydratedCovers;
  if (!hydratePromise) {
    const epoch = coverEpoch;
    const promise = AsyncStorage.getItem(OFFLINE_COVERS_KEY)
      .then((raw) => {
        const map = new Map<string, KeptCover>();
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            for (const [id, kept] of Object.entries(parsed)) {
              if (isKept(kept)) map.set(id, kept);
            }
          }
        }
        if (epoch === coverEpoch) hydratedCovers = map;
        return epoch === coverEpoch ? map : (hydratedCovers ?? new Map());
      })
      .catch(() => {
        if (epoch === coverEpoch) hydratedCovers = new Map();
        return hydratedCovers ?? new Map();
      })
      .finally(() => {
        if (hydratePromise === promise) hydratePromise = null;
      });
    hydratePromise = promise;
  }
  return hydratePromise;
}

/** Who took a cover, once it was read. */
export const coverCreditQueryKey = (pandaId: string) => ["public", "panda-cover-credit", pandaId] as const;

/** Keeps covers on the phone, so that they are there without a connection. */
export function saveOfflineCovers(entries: ReadonlyMap<string, KeptCover>): Promise<void> {
  if (entries.size === 0) return saveChain;
  const run = async () => {
    const epoch = coverEpoch;
    const store = await loadCoverStore();
    if (epoch !== coverEpoch) return;
    for (const [id, cover] of entries) {
      // Re-insert so recently refreshed pandas move to the back of Map iteration order.
      store.delete(id);
      store.set(id, cover);
    }
    while (store.size > MAX_CACHED_COVERS) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      store.delete(oldest);
    }
    const serialized = JSON.stringify(Object.fromEntries(store));
    if (epoch !== coverEpoch) return;
    await AsyncStorage.setItem(OFFLINE_COVERS_KEY, serialized).catch(() => undefined);
  };
  saveChain = saveChain.then(run, run);
  return saveChain;
}

/**
 * Loads cover URLs for the given panda IDs, reusing fresh React Query entries and falling back to
 * AsyncStorage offline covers on network failure. A panda whose cover could not be read is left out.
 */
export async function loadPandaCovers(pandaIds: readonly string[]): Promise<Map<string, string | null>> {
  const uniqueIds = [...new Set(pandaIds.filter(Boolean))];
  const covers = new Map<string, string | null>();
  const missing: string[] = [];
  const now = Date.now();

  for (const id of uniqueIds) {
    const state = queryClient.getQueryState<string | null>(["public", "panda-cover", id]);
    if (
      state &&
      state.status === "success" &&
      !state.isInvalidated &&
      state.dataUpdatedAt > 0 &&
      now - state.dataUpdatedAt < COVER_STALE_TIME
    ) {
      covers.set(id, state.data ?? null);
    } else {
      missing.push(id);
    }
  }

  if (missing.length === 0) return covers;

  const toPersist = new Map<string, KeptCover>();
  for (let start = 0; start < missing.length; start += BATCH) {
    const chunk = missing.slice(start, start + BATCH);
    try {
      const { data, error } = await api.GET("/api/v2/panda-covers", { params: { query: { ids: chunk.join(",") } } });
      if (error || !data) throw new Error("Covers unavailable");
      const found = new Map(data.items.map((cover) => [cover.pandaId, { url: publicMediaUrl(cover.objectKey), credit: cover.attributionText ?? null }]));
      for (const id of chunk) {
        const cover = found.get(id) ?? { url: null, credit: null };
        covers.set(id, cover.url);
        toPersist.set(id, cover);
        queryClient.setQueryData(["public", "panda-cover", id], cover.url);
        queryClient.setQueryData(coverCreditQueryKey(id), cover.credit);
      }
    } catch {
      const fallback = await loadCoverStore();
      for (const id of chunk) {
        const kept = fallback.get(id);
        if (!kept) continue;
        covers.set(id, kept.url);
        queryClient.setQueryData(coverCreditQueryKey(id), kept.credit);
      }
    }
  }

  if (toPersist.size > 0) await saveOfflineCovers(toPersist);
  return covers;
}

/** Those of these pandas whose cover may be put before a fan who did not ask for it: not the photos from Pandapia, whose licence is not settled (#961). */
export function freeCoversQueryOptions(pandaIds: readonly string[]) {
  return queryOptions({
    queryKey: ["public", "panda-covers-free", pandaIds],
    queryFn: async () => {
      await loadPandaCovers(pandaIds);
      return pandaIds.filter((id) => !/pandapia/i.test(queryClient.getQueryData<string | null>(coverCreditQueryKey(id)) ?? ""));
    },
    staleTime: COVER_STALE_TIME,
    networkMode: "always",
    placeholderData: keepPreviousData,
  });
}

let asking: { ids: Set<string>; answer: Promise<Map<string, string | null>> } | null = null;

/** Covers asked for in the same frame go in one request. */
function coverOf(pandaId: string): Promise<string | null> {
  if (!asking) {
    const ids = new Set<string>();
    const answer = new Promise((resolve) => setTimeout(resolve, 16)).then(() => {
      asking = null;
      return loadPandaCovers([...ids]);
    });
    asking = { ids, answer };
  }
  asking.ids.add(pandaId);
  return asking.answer.then((covers) => {
    const url = covers.get(pandaId);
    if (url === undefined) throw new Error("Cover unavailable");
    return url;
  });
}

export function pandaCoverQueryOptions(pandaId: string) {
  return queryOptions({
    queryKey: ["public", "panda-cover", pandaId],
    queryFn: () => coverOf(pandaId),
    staleTime: COVER_STALE_TIME,
    networkMode: "always",
    retry: false,
  });
}
