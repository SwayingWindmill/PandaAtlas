import { queryOptions } from "@tanstack/react-query";

import { type PandaListItem, loadPandaIndex } from "@/features/pandas/pandas";
import { api } from "@/lib/api";
import { loadLifeEvents, loadLineage, loadResidencies } from "@/lib/public-data";
import { queryClient } from "@/lib/query-client";

import { type Owners, type Update } from "./changes";

export interface FollowedChangesSources {
  updates: Update[];
  owners: Owners;
  pandas: Map<string, PandaListItem>;
}

export function findMissingUpdateKinds(
  updates: Update[],
  ids: {
    lineage?: ReadonlySet<string>;
    residencies: ReadonlySet<string>;
    events: ReadonlySet<string>;
    pandas: ReadonlySet<string>;
  },
): Set<"lineage" | "residency" | "life_event" | "panda"> {
  const missing = new Set<"lineage" | "residency" | "life_event" | "panda">();
  for (const update of updates) {
    for (const target of update.targets) {
      if (target.changeType === "removed") continue;
      if (target.resourceKind === "lineage" && ids.lineage && !ids.lineage.has(target.resourceId)) {
        missing.add("lineage");
      } else if (target.resourceKind === "residency" && !ids.residencies.has(target.resourceId)) {
        missing.add("residency");
      } else if (target.resourceKind === "life_event" && !ids.events.has(target.resourceId)) {
        missing.add("life_event");
      } else if (target.resourceKind === "panda" && !ids.pandas.has(target.resourceId)) {
        missing.add("panda");
      }
    }
  }
  return missing;
}

export async function loadFollowedChangesSources(): Promise<FollowedChangesSources> {
  let [updates, lineage, residencies, events, pandas] = await Promise.all([
    api.GET("/api/v2/updates", { params: { query: { limit: 10 } } }),
    loadLineage(),
    loadResidencies(),
    loadLifeEvents(),
    loadPandaIndex(),
  ]);
  if (!updates.data) throw new Error("Updates unavailable");
  const missing = findMissingUpdateKinds(updates.data, {
    lineage: new Set(lineage.map((item) => item.assertionId)),
    residencies: new Set(residencies.map((item) => item.residencyId)),
    events: new Set(events.map((item) => item.eventId)),
    pandas: new Set(pandas.map((item) => item.id)),
  });
  if (missing.size > 0) {
    const reloads: Promise<void>[] = [];
    if (missing.has("lineage")) {
      reloads.push(
        queryClient
          .invalidateQueries({ queryKey: ["public", "lineage"], refetchType: "none" })
          .then(loadLineage)
          .then((next) => {
            lineage = next;
          }),
      );
    }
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
            pandas = next;
          }),
      );
    }
    await Promise.all(reloads);
  }
  return {
    updates: updates.data,
    owners: { lineage, residencies, events },
    pandas: new Map(pandas.map((panda) => [panda.id, panda])),
  };
}

export function followedChangesQueryOptions() {
  return queryOptions({
    queryKey: ["public", "followed-changes"],
    queryFn: loadFollowedChangesSources,
    staleTime: 300_000,
    networkMode: "always",
  });
}
