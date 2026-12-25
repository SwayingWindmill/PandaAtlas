import { useQuery } from "@tanstack/react-query";

import { loadGuestGames, loadGuestSeen, loadGuestVisits } from "@/features/engagement/guest-store";
import { type PandaListItem, loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";
import { useSession } from "@/features/session/session";
import { mergeVisitsWithQueue, useQueuedCheckins } from "@/features/visits/offline-checkin-queue";
import { type Visit, loadVisits } from "@/features/visits/visits";
import { authedApi } from "@/lib/api";
import { failedWithoutData } from "@/lib/query-failed";
import { useRefetchOnFocus } from "@/lib/use-focus-refetch";

import { type GameEntry, type Group, type LifeList, type SeenEntry, baseGroups, buildLifeList } from "./book";

export interface Book {
  list: LifeList;
  pandas: ReadonlyMap<string, PandaListItem>;
  placeNames: ReadonlyMap<string, string>;
  bases: Group[];
  /** Newest first. */
  visits: Visit[];
}

async function loadCloudRecords(): Promise<{ games: GameEntry[]; seen: SeenEntry[]; visits: Visit[] }> {
  const [games, seen, visits] = await Promise.all([
    authedApi.GET("/api/v2/me/panda-book"),
    authedApi.GET("/api/v2/me/seen-pandas"),
    loadVisits(),
  ]);
  if (!games.data || !seen.data) throw new Error("Panda book unavailable");
  return { games: games.data.items, seen: seen.data.items, visits };
}

async function loadGuestRecords() {
  const [games, seen, visits] = await Promise.all([loadGuestGames(), loadGuestSeen(), loadGuestVisits()]);
  return { games, seen: Object.entries(seen).map(([pandaId, entry]) => ({ pandaId, ...entry })), visits };
}

async function loadBook(signedIn: boolean): Promise<Book> {
  const [{ games, seen, visits }, index, places] = await Promise.all([
    signedIn ? loadCloudRecords() : loadGuestRecords(),
    loadPandaIndex(),
    loadPlaces(),
  ]);
  const pandas = new Map(index.map((panda) => [panda.id, panda]));
  // A panda that is no longer published has no name or page to show.
  const isPublished = ({ pandaId }: { pandaId: string }) => pandas.has(pandaId);
  const list = buildLifeList(games.filter(isPublished), seen.filter(isPublished));
  const placeNames = new Map([...places].flatMap(([id, place]) => {
    const name = placeName(place);
    return name ? [[id, name] as const] : [];
  }));
  const placeLike = new Map(
    [...places].map(([id, place]) => [id, { slug: place.slug, placeType: place.placeType, name: placeNames.get(id) ?? null }]),
  );
  const known = new Set(list.entries.map((entry) => entry.pandaId));
  return { list, pandas, placeNames, bases: baseGroups(index.filter((panda) => panda.alive), placeLike, known, visits), visits };
}

/** The pandas and places the fan knows: from the account when signed in, from this device when not. */
export function useBook(): { book: Book | undefined; failed: boolean; retry: () => void } {
  const { state } = useSession();
  const accountId = state.status === "signedIn" ? state.accountId : null;
  const query = useQuery({
    queryKey: accountId ? ["private", accountId, "book"] : ["guest", "book"],
    queryFn: () => loadBook(accountId !== null),
    enabled: accountId !== null || state.status === "signedOut",
    // What a guest keeps is on the device, so it is read without a network too.
    networkMode: accountId ? "online" : "always",
  });
  useRefetchOnFocus(query.refetch);
  const queued = useQueuedCheckins(accountId);
  const book = query.data && queued.length > 0 ? { ...query.data, visits: mergeVisitsWithQueue(query.data.visits, queued) } : query.data;
  return { book, failed: !query.isFetching && failedWithoutData(query), retry: () => void query.refetch() };
}
