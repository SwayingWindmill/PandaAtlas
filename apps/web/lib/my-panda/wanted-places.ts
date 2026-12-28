"use client";

import { useSyncExternalStore } from "react";

/** A place somebody wants to go to. The list stays in this browser; no account is needed. */
export interface WantedPlace {
  slug: string;
  nameZh: string;
  nameEn: string;
}

const STORAGE_KEY = "zhipanda:wanted-places:v1";
const CHANGE_EVENT = "zhipanda:wanted-places-change";
const NONE: readonly WantedPlace[] = [];

let cachedRaw: string | null = null;
let cached: readonly WantedPlace[] = NONE;

function parse(raw: string | null): readonly WantedPlace[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value)
      ? value.filter((item): item is WantedPlace => [item?.slug, item?.nameZh, item?.nameEn].every((text) => typeof text === "string"))
      : NONE;
  } catch {
    return NONE;
  }
}

// useSyncExternalStore needs the same list back until the stored text changes.
function read(): readonly WantedPlace[] {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cached;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parse(raw);
  }
  return cached;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** Puts a place on the list, or takes it off again. */
export function toggleWantedPlace(place: WantedPlace): void {
  const before = read();
  const rest = before.filter((item) => item.slug !== place.slug);
  const next = rest.length < before.length ? rest : [...rest, place];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked: keep the list for this visit.
    cached = next;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useWantedPlaces(): readonly WantedPlace[] {
  return useSyncExternalStore(subscribe, read, () => NONE);
}
