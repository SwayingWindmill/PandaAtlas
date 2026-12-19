import { queryOptions } from "@tanstack/react-query";

import { type PandaListItem, loadPandaIndex } from "@/features/pandas/pandas";
import { api } from "@/lib/api";
import { loadLifeEvents, loadResidencies } from "@/lib/public-data";

import { type WeekDigest, weekDigest } from "./week";

export interface Week {
  digest: WeekDigest | null;
  pandas: Map<string, PandaListItem>;
}

/** Releases are a few a week; this many reaches well past seven days, rollbacks included. */
const UPDATES_READ = 30;

/**
 * This week's releases and the cached public lists that map them to pandas. Pull-to-refresh invalidates
 * `["public"]` so newly published catalog entries reload on demand.
 */
export async function loadWeek(now = new Date()): Promise<Week> {
  const [updates, residencies, events, index] = await Promise.all([
    api.GET("/api/v2/updates", { params: { query: { limit: UPDATES_READ } } }),
    loadResidencies(),
    loadLifeEvents(),
    loadPandaIndex(),
  ]);
  if (!updates.data) throw new Error("Updates unavailable");
  const pandas = new Map(index.map((panda) => [panda.id, panda]));
  const known = new Map(index.map((panda) => [panda.id, panda.birthDate]));
  return { digest: weekDigest(updates.data, { residencies, events }, known, now), pandas };
}

export function weekQueryOptions() {
  return queryOptions({
    queryKey: ["public", "week"],
    queryFn: () => loadWeek(),
    staleTime: 60_000,
    networkMode: "always",
  });
}
