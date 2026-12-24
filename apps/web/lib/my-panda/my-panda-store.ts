"use client";

import { useSyncExternalStore } from "react";

/** The one panda a visitor chose. It stays in this browser; no account is needed. */
export interface MyPanda {
  slug: string;
  nameZh: string;
  nameEn: string;
  photo: string | null;
  focus: PhotoFocus | null;
}

/** Where the face is in a photo, in percent, and how far a round crop zooms in on it. */
export interface PhotoFocus {
  x: number;
  y: number;
  zoom: number;
}

export const MY_PANDA_STORAGE_KEY = "zhipanda:my-panda:v1";
const CHANGE_EVENT = "zhipanda:my-panda-change";

let cachedRaw: string | null = null;
let cachedPanda: MyPanda | null = null;

function parse(raw: string | null): MyPanda | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<MyPanda> | null;
    if (typeof value?.slug !== "string" || typeof value.nameZh !== "string" || typeof value.nameEn !== "string") return null;
    const focus = value.focus;
    return {
      slug: value.slug,
      nameZh: value.nameZh,
      nameEn: value.nameEn,
      photo: typeof value.photo === "string" ? value.photo : null,
      focus: focus && [focus.x, focus.y, focus.zoom].every(Number.isFinite) ? focus : null,
    };
  } catch {
    return null;
  }
}

// useSyncExternalStore needs the same object back until the stored text changes.
function readMyPanda(): MyPanda | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(MY_PANDA_STORAGE_KEY);
  } catch {
    return cachedPanda;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedPanda = parse(raw);
  }
  return cachedPanda;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function saveMyPanda(panda: MyPanda): void {
  try {
    window.localStorage.setItem(MY_PANDA_STORAGE_KEY, JSON.stringify(panda));
  } catch {
    // Storage is blocked: keep the choice for this visit.
    cachedPanda = panda;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Clears the choice if it is still this panda, and says whether it did: a late answer must not undo a newer choice. */
export function forgetMyPanda(slug: string): boolean {
  if (readMyPanda()?.slug !== slug) return false;
  cachedPanda = null;
  try {
    window.localStorage.removeItem(MY_PANDA_STORAGE_KEY);
  } catch {
    // Storage is blocked, so nothing was kept there.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export function useMyPanda(): MyPanda | null {
  return useSyncExternalStore(subscribe, readMyPanda, () => null);
}

function subscribeToClock(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 10_000);
  return () => window.clearInterval(timer);
}

/** The current minute, or null on the server: pages are cached, so clocks only ever run in the browser. */
export function useNow(): Date | null {
  const minute = useSyncExternalStore(subscribeToClock, () => Math.floor(Date.now() / 60_000), () => null);
  return minute === null ? null : new Date(minute * 60_000);
}
