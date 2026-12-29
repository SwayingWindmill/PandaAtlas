import { queryOptions } from "@tanstack/react-query";
import { type FacePanda, facePandas } from "@zhipanda/my-panda/questions";

import { loadPandaIndex } from "@/features/pandas/pandas";
import { rosterQueryOptions } from "@/features/roster/roster";
import { loadLineage } from "@/lib/public-data";

/** The pandas one can be asked about. Without the family tree there are fewer questions, but still some. */
export function askedQueryOptions() {
  return queryOptions({
    queryKey: ["public", "asked"],
    queryFn: async ({ client }): Promise<FacePanda[]> => {
      const [roster, index, lineage] = await Promise.all([client.fetchQuery(rosterQueryOptions()), loadPandaIndex(), loadLineage().catch(() => [])]);
      const sexes = new Map(index.map(({ id, sex }) => [id, sex]));
      const living = roster.map(({ id, slug, name, birthDate, home }) => ({ id, slug, name, birthDate, home: home?.name ?? null, sex: sexes.get(id) ?? ("unknown" as const) }));
      return facePandas(living, index, lineage);
    },
    staleTime: 300_000,
    networkMode: "always",
    // What it is made of has been asked for twice already.
    retry: false,
  });
}
