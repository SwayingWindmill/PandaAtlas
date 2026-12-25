import { createStoredPref } from "@/lib/stored-pref";

import { DEFAULT_PREFS, type MemoryPrefs } from "./on-this-day";

// 那年今天's 少显示, per panda or place, kept on this device. It is a viewing preference with no value
// elsewhere, so it needs no account, works signed out, and costs no server change.

function parse(stored: string | null): MemoryPrefs {
  if (!stored) return DEFAULT_PREFS;
  try {
    const value = JSON.parse(stored) as Partial<MemoryPrefs>;
    return {
      less: Array.isArray(value.less) ? value.less.filter((key): key is string => typeof key === "string") : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const pref = createStoredPref<MemoryPrefs>({
  key: "onThisDay",
  parse,
  serialize: (next) => JSON.stringify(next),
});

export const setMemoryPrefs = pref.set;

/** The stored choice; null until read, so nothing flashes in and out. */
export const useMemoryPrefs = pref.useValue;

export function showLess(prefs: MemoryPrefs, subjectKey: string): MemoryPrefs {
  return prefs.less.includes(subjectKey) ? prefs : { less: [...prefs.less, subjectKey] };
}

export function showAgain(prefs: MemoryPrefs, subjectKey: string): MemoryPrefs {
  return { less: prefs.less.filter((key) => key !== subjectKey) };
}
