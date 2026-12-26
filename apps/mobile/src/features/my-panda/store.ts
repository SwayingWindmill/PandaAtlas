import { useEffect, useState } from "react";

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

/** The current minute. */
export function useNow(): Date {
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const timer = setInterval(() => setMinute(Math.floor(Date.now() / 60_000)), 10_000);
    return () => clearInterval(timer);
  }, []);
  return new Date(minute * 60_000);
}

/** The day on this phone. A screen that asks the clock itself keeps its first answer: the React Compiler caches it, and tabs stay open for days. */
export const useToday = (): string => localToday(useNow());
