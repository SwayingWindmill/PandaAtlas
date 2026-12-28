import { queryOptions } from "@tanstack/react-query";
import { connectFamily, type FamilyMember, FamilyTree } from "@zhipanda/my-panda/family";

import { loadPandaIndex } from "@/features/pandas/pandas";
import { loadLineage } from "@/lib/public-data";

export interface Relative extends FamilyMember {
  id: string;
  name: string;
  gone: boolean;
}

export type PandaTree = FamilyTree<Relative>;

/** Everyone with a published parent or child. */
export function familyQueryOptions() {
  return queryOptions({
    queryKey: ["public", "family-tree"],
    queryFn: async (): Promise<PandaTree> => {
      const [pandas, lineage] = await Promise.all([loadPandaIndex(), loadLineage()]);
      const published = pandas.map(({ id, slug, name, sex, birthDate, deceased }) => ({ id, slug, name, sex: sex ?? ("unknown" as const), born: birthDate, gone: deceased }));
      return new FamilyTree(connectFamily(published, lineage));
    },
    staleTime: 300_000,
    networkMode: "always",
    // What it is made of has been asked for twice already.
    retry: false,
  });
}

export const yearOf = ({ born }: Relative) => born?.slice(0, 4) ?? null;
