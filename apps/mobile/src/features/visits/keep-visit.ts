import { type QueryClient, useQueryClient } from "@tanstack/react-query";

import { track } from "@/features/analytics/analytics";
import {
  guestSeenEntriesQueryKey,
  guestSeenQueryKey,
  guestVisitsQueryKey,
  loadGuestVisits,
  markGuestSeen,
  recordGuestVisit,
  removeGuestVisit,
} from "@/features/engagement/guest-store";
import { type SeenEntry, markSeen, seenEntriesQueryKey, seenIdsQueryKey } from "@/features/engagement/seen";
import { useSession } from "@/features/session/session";

import { enqueueOfflineCheckin, isQueuedVisitId, queueKeyFromVisitId, removeOfflineCheckin } from "./offline-checkin-queue";
import { queuedCheckinKey } from "./offline-checkin-queue-model";
import { type Visit, recordVisit, removeVisit, sortVisits, visitsQueryKey } from "./visits";

export interface Outing {
  placeId: string;
  visitedOn: string;
  note: string;
  pandaIds: readonly string[];
}

/** "sent" once it is where the fan's records live; "waiting" when it goes there with the next connection. */
export type Kept = "sent" | "waiting";

async function keepOnPhone({ placeId, visitedOn, note, pandaIds }: Outing): Promise<Kept> {
  const known = (await loadGuestVisits()).some((visit) => visit.placeId === placeId && visit.visitedOn === visitedOn);
  if (!known || note) await recordGuestVisit(placeId, visitedOn, note || null);
  for (const pandaId of pandaIds) await markGuestSeen(pandaId, visitedOn, placeId);
  return "sent";
}

/** The account's lists as they are now, without waiting for them to be read again: that may fail. */
async function showKept(client: QueryClient, accountId: string, visit: Visit, pandaIds: readonly string[]) {
  const [visits, entries] = [visitsQueryKey(accountId), seenEntriesQueryKey(accountId)];
  // An answer from before the visit must not come in after it.
  await Promise.all([visits, entries].map((queryKey) => client.cancelQueries({ queryKey })));
  client.setQueryData<Visit[]>(visits, (known) => known && sortVisits([visit, ...known.filter(({ checkinId }) => checkinId !== visit.checkinId)]));
  const { visitedOn: seenOn, placeId } = visit;
  client.setQueryData<SeenEntry[]>(
    entries,
    (known) => known && [...known.filter((entry) => !(pandaIds.includes(entry.pandaId) && entry.seenOn === seenOn && entry.placeId === placeId)), ...pandaIds.map((pandaId) => ({ pandaId, seenOn, placeId, note: null }))],
  );
}

async function keepInAccount(client: QueryClient, accountId: string, { placeId, visitedOn, note, pandaIds }: Outing): Promise<Kept> {
  const waiting = { accountId, placeId, visitedOn, note: note || null };
  let visit: Visit;
  try {
    visit = await recordVisit(placeId, visitedOn, note || null);
  } catch {
    await enqueueOfflineCheckin({ ...waiting, visitSynced: false, pandaIds });
    return "waiting";
  }
  const marked = await Promise.all(pandaIds.map((id) => markSeen(id, visitedOn, placeId).catch(() => false)));
  const left = pandaIds.filter((_, index) => !marked[index]);
  await showKept(client, accountId, visit, pandaIds.filter((id) => !left.includes(id)));
  if (left.length === 0) return "sent";
  await enqueueOfflineCheckin({ ...waiting, visitSynced: true, pandaIds: left });
  return "waiting";
}

/** Writes down a day at a place and who was seen there, or takes one back. */
export function useVisitKeeper() {
  const { state } = useSession();
  const queryClient = useQueryClient();
  const accountId = state.status === "signedIn" ? state.accountId : null;

  const refresh = () =>
    Promise.all(
      (accountId
        ? [visitsQueryKey(accountId), seenIdsQueryKey(accountId), seenEntriesQueryKey(accountId)]
        : [guestVisitsQueryKey, guestSeenQueryKey, guestSeenEntriesQueryKey]
      ).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );

  return {
    async keep(outing: Outing): Promise<Kept> {
      if (!accountId && state.status !== "signedOut") throw new Error("The session is not known yet");
      const kept = await (accountId ? keepInAccount(queryClient, accountId, outing) : keepOnPhone(outing));
      track("checkin", { place: outing.placeId });
      void refresh();
      return kept;
    },
    async remove({ checkinId, placeId, visitedOn }: Visit): Promise<void> {
      if (!accountId) await removeGuestVisit(checkinId);
      else if (isQueuedVisitId(checkinId)) await removeOfflineCheckin(queueKeyFromVisitId(checkinId));
      else {
        await removeVisit(checkinId);
        await removeOfflineCheckin(queuedCheckinKey(accountId, placeId, visitedOn));
      }
      void refresh();
    },
  };
}
