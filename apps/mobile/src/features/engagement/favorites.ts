import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { track } from "@/features/analytics/analytics";
import { guestFavoritesQueryOptions, setGuestFollowing } from "@/features/engagement/guest-store";
import { useSession } from "@/features/session/session";
import { authedApi } from "@/lib/api";
import { tapHaptic } from "@/lib/haptics";
import { queryClient } from "@/lib/query-client";

const favoritesKey = (accountId: string) => ["private", accountId, "favorites"] as const;

async function loadFavorites(): Promise<string[]> {
  const { data } = await authedApi.GET("/api/v2/me/favorites");
  if (!data) throw new Error("Favorites unavailable");
  return data.items.map((item) => item.pandaId);
}

/** Optimistically update only this panda, so concurrent follow actions do not undo each other. */
export async function setFollowing(accountId: string, pandaId: string, following: boolean): Promise<boolean> {
  const key = favoritesKey(accountId);
  await queryClient.cancelQueries({ queryKey: key });
  const before = queryClient.getQueryData<string[]>(key);
  if (before) {
    queryClient.setQueryData<string[]>(key, (current) => {
      if (!current) return current;
      return following ? [...new Set([...current, pandaId])] : current.filter((id) => id !== pandaId);
    });
  }
  try {
    const { response } = following
      ? await authedApi.POST("/api/v2/me/favorites/{pandaId}", { params: { path: { pandaId } } })
      : await authedApi.DELETE("/api/v2/me/favorites/{pandaId}", { params: { path: { pandaId } } });
    if (!response.ok) throw new Error("Favorite update failed");
    return true;
  } catch {
    if (before) {
      const wasFollowing = before.includes(pandaId);
      queryClient.setQueryData<string[]>(key, (current) => {
        if (!current) return current;
        return wasFollowing ? [...new Set([...current, pandaId])] : current.filter((id) => id !== pandaId);
      });
    }
    return false;
  } finally {
    // Onboarding may follow before the first favorites query has finished.
    if (!before) void queryClient.invalidateQueries({ queryKey: key });
  }
}

export interface Followed {
  /** Panda ids of the account or this phone; null until they are read, which is not the same as none. */
  ids: ReadonlySet<string> | null;
  failed: boolean;
  reload: () => void;
}

export function useFollowed(): Followed {
  const { state } = useSession();
  const accountId = state.status === "signedIn" ? state.accountId : null;
  const signedOut = state.status === "signedOut";
  const remote = useQuery({
    queryKey: favoritesKey(accountId ?? ""),
    queryFn: loadFavorites,
    enabled: accountId !== null,
  });
  const guest = useQuery({
    ...guestFavoritesQueryOptions(),
    enabled: signedOut,
  });
  const stored = accountId !== null ? remote : guest;
  const ids = useMemo(() => {
    if (accountId !== null) return remote.data ? new Set(remote.data) : null;
    if (signedOut) return guest.data ? new Set(guest.data) : null;
    return null;
  }, [accountId, guest.data, remote.data, signedOut]);
  // A paused read waits for a connection: to a fan that is as good as failed.
  return { ids, failed: !ids && (state.status === "unavailable" || stored.isError || stored.isPaused), reload: () => void stored.refetch() };
}

export function useFollowPanda(pandaId: string, slug: string): { following: boolean; toggle: () => void } {
  const { state } = useSession();
  const following = useFollowed().ids?.has(pandaId) ?? false;
  return {
    following,
    toggle: () => {
      tapHaptic();
      if (!following) track("panda_follow", { slug });
      if (state.status === "signedOut") void setGuestFollowing(pandaId, !following);
      else if (state.status === "signedIn") void setFollowing(state.accountId, pandaId, !following);
    },
  };
}
