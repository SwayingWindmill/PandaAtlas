import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api";

export interface VenueNews {
  id: string;
  headline: string;
  sourceUrl: string;
  sourcePublisher: string;
  publishedOn: string;
}

/** What a place announced lately, newest first: its own headline and link. */
export function venueNewsQueryOptions(institution: string) {
  return queryOptions({
    queryKey: ["public", "venue-news", institution],
    staleTime: 300_000,
    networkMode: "always",
    queryFn: async (): Promise<VenueNews[]> => {
      const { data } = await api.GET("/api/v2/venue-news", { params: { query: { institution } } });
      if (!data) throw new Error("Venue news unavailable");
      return data.items
        .filter((item) => item.sourceUrl.startsWith("https://"))
        .map(({ id, headline, sourceUrl, sourcePublisher, publishedOn }) => ({ id, headline, sourceUrl, sourcePublisher, publishedOn }));
    },
  });
}
