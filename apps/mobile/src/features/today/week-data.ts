import { queryOptions } from "@tanstack/react-query";

import { type PandaListItem, loadPandaIndex } from "@/features/pandas/pandas";
import { api } from "@/lib/api";
import { loadLifeEvents, loadResidencies } from "@/lib/public-data";
import { queryClient } from "@/lib/query-client";

import { findMissingUpdateKinds } from "./followed-changes-data";
import { type WeekDigest, weekDigest } from "./week";

export interface Week {
  digest: WeekDigest | null;
  pandas: Map<string, PandaListItem>;
}

/** Releases are a few a week; this many reaches well past seven days, rollbacks included. */
const UPDATES_READ = 30;

/**
 * This week's releases and the cached public lists that map them to pandas. Pull-to-refresh invalidates
 * `["public"]` so newly published catalog entries reload on demand, and missing update targets trigger
 * a one-time reload of only the affected list to avoid release skew.
 */
export async function loadWeek(now = new Date()): Promise<Week> {
  let [updates, residencies, events, index] = await Promise.all([
    api.GET("/api/v2/updates", { params: { query: { limit: UPDATES_READ } } }),
    loadResidencies(),
    loadLifeEvents(),
    loadPandaIndex(),
  ]);
  if (!updates.data) throw new Error("Updates unavailable");
  const missing = findMissingUpdateKinds(updates.data, {
    residencies: new Set(residencies.map((item) => item.residencyId)),
    events: new Set(events.map((item) => item.eventId)),
    pandas: new Set(index.map((item) => item.id)),
  });
  if (missing.size > 0) {
    const reloads: Promise<void>[] = [];
    if (missing.has("residency")) {
      reloads.push(
        queryClient
          .invalidateQueries({ queryKey: ["public", "residencies"], refetchType: "none" })
          .then(loadResidencies)
          .then((next) => {
            residencies = next;
          }),
      );
    }
    if (missing.has("life_event")) {
      reloads.push(
        queryClient
          .invalidateQueries({ queryKey: ["public", "life-events"], refetchType: "none" })
          .then(loadLifeEvents)
          .then((next) => {
            events = next;
          }),
      );
    }
    if (missing.has("panda")) {
      reloads.push(
        queryClient
          .invalidateQueries({ queryKey: ["public", "panda-index"], refetchType: "none" })
          .then(loadPandaIndex)
          .then((next) => {
            index = next;
          }),
      );
    }
    await Promise.all(reloads);
  }
  const pandas = new Map(index.map((panda) => [panda.id, panda]));
  const known = new Map(index.map((panda) => [panda.id, panda.birthDate]));
  return { digest: weekDigest(updates.data, { residencies, events }, known, now), pandas };
}

export function weekQueryOptions() {
  return queryOptions({
    queryKey: ["public", "week"],
    queryFn: () => loadWeek(),
    staleTime: 300_000,
    networkMode: "always",
  });
}
