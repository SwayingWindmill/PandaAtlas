"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { checkinsQueryOptions, fanMutationOptions } from "@/features/fan/api/queries";
import { beginSignIn, privateReadStatus, redirectedToSignIn, useFanSession } from "@/features/fan/api/session";
import { isEngagementUiEnabled } from "@/lib/feature-flags";

function localDate(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Whether the visitor wrote down being at a place today, and the way to write it down or take it back. */
export function useCheckin(placeId: string, returnPath: string) {
  const enabled = isEngagementUiEnabled();
  const session = useFanSession(enabled);
  const checkins = useQuery({ ...checkinsQueryOptions, enabled: enabled && session.status === "ready" });
  const [failed, setFailed] = useState(false);
  const create = useMutation(fanMutationOptions.createCheckin());
  const remove = useMutation(fanMutationOptions.removeCheckin());
  const today = localDate();
  const status = privateReadStatus(session.status, checkins);
  const current = checkins.data?.find((item) => item.placeId === placeId && item.visitedOn === today);

  function toggle() {
    if (status === "signed-out") {
      beginSignIn(returnPath);
      return;
    }
    setFailed(false);
    const onError = (error: Error) => {
      if (!redirectedToSignIn(error, returnPath)) setFailed(true);
    };
    if (current) remove.mutate(current.checkinId, { onError });
    else create.mutate({ placeId, visitedOn: today, note: null }, { onError });
  }

  return {
    enabled,
    today,
    checked: current !== undefined,
    busy: create.isPending || remove.isPending || status === "loading",
    failed: failed || status === "blocked" || status === "unavailable",
    toggle,
  };
}
