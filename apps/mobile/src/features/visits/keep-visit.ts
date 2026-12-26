import { useQueryClient } from "@tanstack/react-query";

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
import { markSeen, seenEntriesQueryKey, seenIdsQueryKey } from "@/features/engagement/seen";
import { useSession } from "@/features/session/session";

import { enqueueOfflineCheckin, isQueuedVisitId, queueKeyFromVisitId, removeOfflineCheckin } from "./offline-checkin-queue";
import { queuedCheckinKey } from "./offline-checkin-queue-model";
import { type Visit, recordVisit, removeVisit, visitsQueryKey } from "./visits";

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

async function keepInAccount(accountId: string, { placeId, visitedOn, note, pandaIds }: Outing): Promise<Kept> {
  const waiting = { accountId, placeId, visitedOn, note: note || null };
  try {
    await recordVisit(placeId, visitedOn, note || null);
  } catch {
    await enqueueOfflineCheckin({ ...waiting, visitSynced: false, pandaIds });
    return "waiting";
  }
  const marked = await Promise.all(pandaIds.map((id) => markSeen(id, visitedOn, placeId).catch(() => false)));
  const left = pandaIds.filter((_, index) => !marked[index]);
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
      const kept = await (accountId ? keepInAccount(accountId, outing) : keepOnPhone(outing));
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
