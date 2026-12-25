import { useQuery } from "@tanstack/react-query";

import { loadGuestGames, loadGuestSeen, loadGuestVisits } from "@/features/engagement/guest-store";
import { type PandaListItem, loadPandaIndex, loadPlaces, placeName } from "@/features/pandas/pandas";
import { useSession } from "@/features/session/session";
import { mergeVisitsWithQueue, useQueuedCheckins } from "@/features/visits/offline-checkin-queue";
import { type Visit, loadVisits } from "@/features/visits/visits";
import { authedApi } from "@/lib/api";
import { useRefetchOnFocus } from "@/lib/use-focus-refetch";

import { type GameEntry, type Group, type LifeList, type SeenEntry, baseGroups, buildLifeList, mergeGames } from "./book";

export interface Book {
  list: LifeList;
  pandas: ReadonlyMap<string, PandaListItem>;
  placeNames: ReadonlyMap<string, string>;
  bases: Group[];
  /** Newest first. */
  visits: Visit[];
}

async function loadCloudRecords(): Promise<{ games: GameEntry[]; seen: SeenEntry[]; visits: Visit[] }> {
  const [games, seen, visits, onDevice] = await Promise.all([
    authedApi.GET("/api/v2/me/panda-book"),
    authedApi.GET("/api/v2/me/seen-pandas"),
    loadVisits(),
    loadGuestGames(),
  ]);
  if (!games.data || !seen.data) throw new Error("Panda book unavailable");
  return { games: mergeGames(games.data.items, onDevice), seen: seen.data.items, visits };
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

export interface BookState {
  book: Book | undefined;
  /** Why there is no book, in words for the fan. */
  problem: string | null;
  /** Null where asking again does not help: the session looks for the account by itself. */
  retry: (() => void) | null;
}

/** The pandas and places the fan knows: from the account when signed in, from this device when not. */
export function useBook(): BookState {
  const { state } = useSession();
  const accountId = state.status === "signedIn" ? state.accountId : null;
  const enabled = accountId !== null || state.status === "signedOut";
  const query = useQuery({
    queryKey: accountId ? ["private", accountId, "book"] : ["guest", "book"],
    queryFn: () => loadBook(accountId !== null),
    enabled,
    // What a guest keeps is on the device, so it is read without a network too.
    networkMode: accountId ? "online" : "always",
  });
  useRefetchOnFocus(query.refetch, enabled);
  const queued = useQueuedCheckins(accountId);
  const retry = () => void query.refetch();
  // A guest's records can still be cached here; they are not those of an account that cannot be opened.
  if (state.status === "unavailable") return { book: undefined, problem: "账号暂时不可用，请稍后再试。", retry: null };
  if (query.data) {
    return { book: queued.length > 0 ? { ...query.data, visits: mergeVisitsWithQueue(query.data.visits, queued) } : query.data, problem: null, retry };
  }
  const waiting = queued.length > 0 ? `新记的 ${queued.length} 次打卡先存在手机上，连上后会传上去。` : "";
  const problem = query.fetchStatus === "paused" ? `现在没有网络，连上后再看你的记录。${waiting}` : !query.isFetching && query.isError ? "你的记录暂时没读出来。" : null;
  return { book: undefined, problem, retry };
}
