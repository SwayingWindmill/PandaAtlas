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
  seen: SeenEntry[];
  failed: boolean;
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
  const visits = accountId ? (stored.data || queued.length > 0 ? mergeVisitsWithQueue(stored.data ?? [], queued) : undefined) : stored.data;
  return {
    accountId,
    visits,
    seen: mergeSeenWithQueue((accountId ? remoteSeen : localSeen).data ?? [], accountId ? queued : []),
    failed: state.status === "unavailable" || (!visits && stored.isError),
    reload: () => void stored.refetch(),
  };
}
