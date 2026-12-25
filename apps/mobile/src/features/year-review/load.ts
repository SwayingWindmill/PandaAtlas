import { useQuery } from "@tanstack/react-query";

import { loadCheckins } from "@/features/checkin/checkin";
import { mergeGames } from "@/features/book/book";
import { loadGuestGames } from "@/features/engagement/guest-store";
import { localToday } from "@/features/engagement/seen";
import { type PandaListItem, loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";
import { useSession } from "@/features/session/session";
import { loadVisits } from "@/features/visits/visits";
import { authedApi } from "@/lib/api";

import { type YearReview, yearReview, yearReviewQueryKey } from "./year-review";

export interface YearReviewData {
  review: YearReview;
  pandas: ReadonlyMap<string, PandaListItem>;
  placeNames: ReadonlyMap<string, string>;
  /** Pandas met in all, not only this year. */
  met: number;
}

async function loadYearReview(year: number, today: string): Promise<YearReviewData> {
  const [games, onDevice, seen, visits, checkins, index, places] = await Promise.all([
    authedApi.GET("/api/v2/me/panda-book"),
    loadGuestGames(),
    authedApi.GET("/api/v2/me/seen-pandas"),
    loadVisits(),
    loadCheckins(today),
    loadPandaIndex(),
    loadPlaces(),
  ]);
  if (!games.data || !seen.data) throw new Error("Year review unavailable");
  const placeNames = new Map(
    [...places].flatMap(([id, place]) => {
      const name = placeName(place);
      return name ? [[id, name] as const] : [];
    }),
  );
  const pandas = new Map(index.map((panda) => [panda.id, panda]));
  // Counted as on 我: with what is only on this phone, without a panda that is no longer published.
  const named = mergeGames(games.data.items, onDevice);
  const met = new Set([...named, ...seen.data.items].map((item) => item.pandaId).filter((id) => pandas.has(id))).size;
  return {
    review: yearReview({ year, today, games: named, seen: seen.data.items, visits, checkins: checkins.days }),
    pandas,
    placeNames,
    met,
  };
}

/** The signed-in fan's review of `year`; idle while signed out. */
export function useYearReview(year: number) {
  const { state } = useSession();
  const accountId = state.status === "signedIn" ? state.accountId : null;
  const today = localToday();
  return useQuery({
    queryKey: yearReviewQueryKey(accountId, year, today),
    queryFn: () => loadYearReview(year, today),
    enabled: accountId !== null,
  });
}
