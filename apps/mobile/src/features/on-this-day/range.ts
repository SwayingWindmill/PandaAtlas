import { addDays } from "@/features/milestones/milestones";

import type { Memory } from "./on-this-day";

/** Today and the days of the month that starts with it. */
export function comingDays(today: string): string[] {
  return Array.from({ length: 31 }, (_, index) => addDays(today, index));
}

/** A memory's sentence is written for the day itself; on a day still to come it says so. */
export function sentenceOn(memory: Pick<Memory, "text">, day: string, today: string): string {
  return day === today ? memory.text : memory.text.replace("年前的今天", "年前的这天").replace(/^今天/, "这天");
}
