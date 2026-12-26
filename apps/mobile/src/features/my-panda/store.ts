import { useSyncExternalStore } from "react";

import { localToday } from "@/features/engagement/seen";
import { createStoredPref } from "@/lib/stored-pref";

import { type MyPanda, parseMyPanda } from "./my-panda";

/** Wrapped, so "not read yet" (null) and "none chosen" stay apart. */
const pref = createStoredPref<{ panda: MyPanda | null }>({
  key: "zhipanda:my-panda:v1",
  parse: (stored) => ({ panda: parseMyPanda(stored) }),
  serialize: ({ panda }) => JSON.stringify(panda),
});

export function chooseMyPanda({ id, slug, name }: MyPanda): void {
  pref.set({ panda: { id, slug, name } });
}

export const useMyPanda = pref.useValue;

const minuteNow = () => Math.floor(Date.now() / 60_000);
const watching = new Set<() => void>();
let minute = minuteNow();
let timer: ReturnType<typeof setInterval> | undefined;

function look() {
  if (minute === minuteNow()) return;
  minute = minuteNow();
  for (const tell of watching) tell();
}

function watch(tell: () => void) {
  watching.add(tell);
  timer ??= setInterval(look, 10_000);
  look();
  return () => {
    watching.delete(tell);
    if (watching.size > 0) return;
    clearInterval(timer);
    timer = undefined;
  };
}

function readMinute() {
  if (watching.size === 0) minute = minuteNow();
  return minute;
}

/** The current minute. One clock for all screens, so that none is a day behind another. */
export function useNow(): Date {
  return new Date(useSyncExternalStore(watch, readMinute, readMinute) * 60_000);
}

/** The day on this phone. A screen that asks the clock itself keeps its first answer: the React Compiler caches it, and tabs stay open for days. */
export const useToday = (): string => localToday(useNow());
