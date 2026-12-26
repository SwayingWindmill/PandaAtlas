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

/** Changes a list of the account that was read before, without waiting for it to be read again: that may fail. */
async function change<Row>(client: QueryClient, queryKey: readonly string[], to: (known: Row[]) => Row[]) {
  // An answer from before the change must not come in after it.
  await client.cancelQueries({ queryKey });
  client.setQueryData<Row[]>(queryKey, (known) => known && to(known));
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
  const met = pandaIds.filter((_, index) => marked[index]);
  await change<Visit>(client, visitsQueryKey(accountId), (known) => sortVisits([visit, ...known.filter(({ checkinId }) => checkinId !== visit.checkinId)]));
  // The account holds one meeting with each panda, the last one written down.
  await change<SeenEntry>(client, seenEntriesQueryKey(accountId), (known) => [
    ...known.filter(({ pandaId }) => !met.includes(pandaId)),
    ...met.map((pandaId) => ({ pandaId, seenOn: visitedOn, placeId, note: null })),
  ]);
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
        await change<Visit>(queryClient, visitsQueryKey(accountId), (known) => known.filter((visit) => visit.checkinId !== checkinId));
        await removeOfflineCheckin(queuedCheckinKey(accountId, placeId, visitedOn));
      }
      void refresh();
    },
  };
}
