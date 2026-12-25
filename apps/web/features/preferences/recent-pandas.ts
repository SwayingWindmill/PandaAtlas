import { useMemo, useSyncExternalStore } from "react";

/** The pandas looked at last, in this browser only. The key is the one earlier versions of the site wrote. */
export const RECENT_PANDAS_KEY = "panda-atlas:profile-preferences";
const CHANGE_EVENT = "zhipanda:recent-pandas-change";
const RECENT_KEPT = 12;

/** Panda IDs, the latest first. */
export function parseRecentPandas(raw: string | null): string[] {
  try {
    const recent = (JSON.parse(raw ?? "null") as { recent?: unknown } | null)?.recent;
    return Array.isArray(recent) ? recent.map((entry) => entry?.id).filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(RECENT_PANDAS_KEY);
  } catch {
    return null;
  }
}

function write(ids: string[]): void {
  try {
    window.localStorage.setItem(RECENT_PANDAS_KEY, JSON.stringify({ version: 2, recent: ids.map((id) => ({ id })) }));
  } catch {
    // Storage is blocked or full, so this visit is not remembered.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function recordRecentPanda(id: string): void {
  write([id, ...parseRecentPandas(readRaw()).filter((other) => other !== id)].slice(0, RECENT_KEPT));
}

export function clearRecentPandas(): void {
  write([]);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function useRecentPandas(): string[] {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => parseRecentPandas(raw), [raw]);
}
