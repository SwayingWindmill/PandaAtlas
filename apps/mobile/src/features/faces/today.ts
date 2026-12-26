import { useToday } from "@/features/my-panda/store";
import { createStoredPref } from "@/lib/stored-pref";

interface Done {
  day: string;
  /** How many faces have been found that day. */
  found: number;
}

const pref = createStoredPref<Done>({
  key: "zhipanda:today-faces:v1",
  parse: (stored) => {
    try {
      const value = JSON.parse(stored ?? "null") as Partial<Done> | null;
      if (typeof value?.day === "string" && Number.isInteger(value.found)) return { day: value.day, found: value.found! };
    } catch {
      // Unreadable is the same as none.
    }
    return { day: "", found: 0 };
  },
  serialize: JSON.stringify,
});

/** How many of today's faces this fan has found; null until it is read. */
export function useFoundToday(): number | null {
  const today = useToday();
  const done = pref.useValue();
  return done && (done.day === today ? done.found : 0);
}

/** `day` is the one whose face it was: midnight may have passed since. */
export async function countFace(day: string): Promise<void> {
  const done = await pref.read();
  pref.set({ day, found: (done.day === day ? done.found : 0) + 1 });
}
