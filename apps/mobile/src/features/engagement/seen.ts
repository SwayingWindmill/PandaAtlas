import { queryOptions } from "@tanstack/react-query";

import { authedApi } from "@/lib/api";

export interface SeenEntry {
  pandaId: string;
  seenOn: string | null;
  placeId: string | null;
  note: string | null;
}

/** Today in the fan's own time zone, as the API's date. */
export function localToday(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export async function loadSeenEntries(): Promise<SeenEntry[]> {
  const { data } = await authedApi.GET("/api/v2/me/seen-pandas");
  if (!data) throw new Error("Seen pandas unavailable");
  return data.items.map((item) => ({
    pandaId: item.pandaId,
    seenOn: item.seenOn ?? null,
    placeId: item.placeId ?? null,
    note: item.note ?? null,
  }));
}

export function seenEntriesQueryKey(accountId: string) {
  return ["private", accountId, "seen-entries"] as const;
}

export function seenEntriesQueryOptions(accountId: string) {
  return queryOptions({
    queryKey: seenEntriesQueryKey(accountId),
    staleTime: 60_000,
    queryFn: loadSeenEntries,
  });
}

export function seenIdsQueryKey(accountId: string) {
  return ["private", accountId, "seen-ids"] as const;
}

export async function markSeen(pandaId: string, seenOn: string, placeId?: string | null): Promise<boolean> {
  const { response } = await authedApi.PUT("/api/v2/me/seen-pandas/{pandaId}", {
    params: { path: { pandaId } },
    body: { seenOn, ...(placeId ? { placeId } : {}) },
  });
  return response.ok;
}

/** "2026-10-26" → "10月26日". */
export function shortDay(day: string): string {
  const [, month, date] = day.split("-");
  return `${Number(month)}月${Number(date)}日`;
}
