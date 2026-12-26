import { queryOptions } from "@tanstack/react-query";

import { loadLearningCatalog } from "./load";

export function learningQueryOptions() {
  return queryOptions({
    queryKey: ["public", "learning-catalog"],
    queryFn: loadLearningCatalog,
    staleTime: 300_000,
    networkMode: "always",
  });
}
