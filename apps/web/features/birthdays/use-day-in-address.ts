"use client";

import { useSyncExternalStore } from "react";

import { parseDayKey } from "./birthdays";

const CHANGE_EVENT = "zhipanda:birthday-day";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readDay(): string | null {
  const key = window.location.hash.slice(1);
  return parseDayKey(key) ? key : null;
}

/** The chosen day, kept behind the # of the address: a link opens on the same day, and every visitor gets the same cached page. */
export function useDayInAddress(): [string | null, (key: string) => void] {
  const day = useSyncExternalStore(subscribe, readDay, () => null);
  function pick(key: string) {
    window.history.replaceState(window.history.state, "", `#${key}`);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return [day, pick];
}
