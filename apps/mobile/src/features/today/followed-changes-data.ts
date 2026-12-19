import { queryOptions } from "@tanstack/react-query";

import { type PandaListItem, loadPandaIndex } from "@/features/pandas/pandas";
import { api } from "@/lib/api";
import { loadLifeEvents, loadLineage, loadResidencies } from "@/lib/public-data";

import { type Owners, type Update } from "./changes";

export interface FollowedChangesSources {
  updates: Update[];
  owners: Owners;
  pandas: Map<string, PandaListItem>;
}

export async function loadFollowedChangesSources(): Promise<FollowedChangesSources> {
  const [updates, lineage, residencies, events, pandas] = await Promise.all([
    api.GET("/api/v2/updates", { params: { query: { limit: 10 } } }),
    loadLineage(),
    loadResidencies(),
    loadLifeEvents(),
    loadPandaIndex(),
  ]);
  if (!updates.data) throw new Error("Updates unavailable");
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
