import { useQuery } from "@tanstack/react-query";

import { guestSeenEntriesQueryOptions, guestVisitsQueryOptions } from "@/features/engagement/guest-store";
import { type SeenEntry, seenEntriesQueryOptions } from "@/features/engagement/seen";
import { useSession } from "@/features/session/session";
import { mergeSeenWithQueue, mergeVisitsWithQueue, useQueuedCheckins } from "@/features/visits/offline-checkin-queue";
import { type Visit, visitsQueryOptions } from "@/features/visits/visits";
import { useRefetchOnFocus } from "@/lib/use-focus-refetch";

export interface MyRecords {
  accountId: string | null;
  /** Undefined until they are read. */
  visits: Visit[] | undefined;
  seen: SeenEntry[] | undefined;
  /** Something could not be read, or not again: what is here may be old, or only what waits on this phone. */
  failed: boolean;
  /** Everything is here, though it may be old when `failed`. */
  whole: boolean;
  reload: () => void;
}

/** Where this fan has been and whom they met there: the account's records or the phone's, with those still waiting to be sent. */
export function useMyRecords(): MyRecords {
  const { state } = useSession();
  const accountId = state.status === "signedIn" ? state.accountId : null;
  const guest = state.status === "signedOut";
  const queued = useQueuedCheckins(accountId);
  const remote = useQuery({ ...visitsQueryOptions(accountId ?? ""), enabled: accountId !== null });
  const local = useQuery({ ...guestVisitsQueryOptions(), enabled: guest });
  const remoteSeen = useQuery({ ...seenEntriesQueryOptions(accountId ?? ""), enabled: accountId !== null });
  const localSeen = useQuery({ ...guestSeenEntriesQueryOptions(), enabled: guest });
  useRefetchOnFocus(remote.refetch, accountId !== null);
  const stored = accountId ? remote : local;
  const storedSeen = accountId ? remoteSeen : localSeen;
  // A paused read waits for a connection: to a fan that is as good as failed.
  const missing = [stored, storedSeen].some((query) => query.isError || (!query.data && query.isPaused));
  const visits = accountId ? (stored.data || queued.length > 0 ? mergeVisitsWithQueue(stored.data ?? [], queued) : undefined) : stored.data;
  return {
    accountId,
    visits,
    seen: storedSeen.data || queued.length > 0 ? mergeSeenWithQueue(storedSeen.data ?? [], accountId ? queued : []) : undefined,
    failed: state.status === "unavailable" || missing,
    whole: state.status !== "unavailable" && Boolean(stored.data && storedSeen.data),
    reload: () => {
      void stored.refetch();
      void storedSeen.refetch();
    },
  };
}
