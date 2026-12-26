import type { components } from "@zhipanda/api-client";





// 合集: private lists a signed-in fan makes of pandas, the same collections the website's 收藏与合集 shows.

export type Collection = components["schemas"]["CollectionDto"];

/** Newest change first, so a list the fan just touched is on top. */
export function sortCollections(collections: Collection[]): Collection[] {
  return [...collections].sort(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name, "zh-CN"),
  );
}
