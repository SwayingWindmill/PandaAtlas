import { useQuery } from "@tanstack/react-query";

import { lookAlikePairs } from "@/features/compare/look-alikes";
import { loadPandaIndex } from "@/features/pandas/pandas";
import { loadLineage } from "@/lib/public-data";

const NONE: ReadonlySet<string> = new Set();

/** The slugs of the pandas born on one day to one mother. Empty while loading and when the family tree cannot be read. */
export function useTwins(): ReadonlySet<string> {
  const { data } = useQuery({
    queryKey: ["public", "twins"],
    staleTime: 300_000,
    queryFn: async () => {
      const [pandas, links] = await Promise.all([loadPandaIndex(), loadLineage()]);
      return new Set(lookAlikePairs(pandas, links, []).flatMap((pair) => (pair.kind === "twins" ? [pair.a.slug, pair.b.slug] : [])));
    },
  });
  return data ?? NONE;
}
