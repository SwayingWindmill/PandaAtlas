import { queryOptions } from "@tanstack/react-query";

import { loadPandaIndex } from "@/features/pandas/pandas";
import { api } from "@/lib/api";

import { toNews } from "./news";

/** The latest first. */
export function newsQueryOptions() {
  return queryOptions({
    queryKey: ["public", "panda-news"],
    staleTime: 300_000,
    networkMode: "always",
    queryFn: async () => {
      const [{ data }, known] = await Promise.all([api.GET("/api/v2/panda-news"), loadPandaIndex()]);
      if (!data) throw new Error("Panda news unavailable");
      return toNews(data.items, known);
    },
  });
}
