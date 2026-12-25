"use client";

import { useQueries } from "@tanstack/react-query";

import { MAX_FACES, type PandaFaceCard } from "@/features/my-pandas/panda-face-card";
import { apiRequestError } from "@/lib/api/request";
import type { PublicLocale } from "@/lib/locales";

/** These IDs say what a visitor looks at, so they are asked for without saying who asks. */
async function fetchFaces(query: URLSearchParams): Promise<PandaFaceCard[]> {
  const response = await fetch(`/api/panda-faces?${query}`, { credentials: "omit" });
  if (!response.ok) throw await apiRequestError(response);
  return ((await response.json()) as { faces: PandaFaceCard[] }).faces;
}

/** The faces for these panda IDs, in the same order. Pandas that are no longer published are missing from it. */
export function useFaces(ids: readonly string[], locale: PublicLocale, { birthdays = false } = {}) {
  const batches = Array.from({ length: Math.ceil(ids.length / MAX_FACES) }, (_, index) =>
    ids.slice(index * MAX_FACES, (index + 1) * MAX_FACES).join(","));
  const queries = useQueries({
    queries: batches.map((batch) => ({
      queryKey: ["panda-faces", locale, birthdays, batch],
      queryFn: () => fetchFaces(new URLSearchParams({ ids: batch, locale, ...(birthdays ? { birthdays: "1" } : {}) })),
      staleTime: 5 * 60_000,
    })),
  });
  return {
    faces: queries.flatMap((query) => query.data ?? []),
    loading: queries.some((query) => query.isPending),
    failed: queries.some((query) => query.isError),
    retry: () => queries.forEach((query) => { if (query.isError) void query.refetch(); }),
  };
}
