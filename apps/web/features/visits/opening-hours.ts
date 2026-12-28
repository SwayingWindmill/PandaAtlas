import type { V2InstitutionPlace } from "@/features/public-content/public-v2";

export type VisitHours = NonNullable<NonNullable<V2InstitutionPlace["visitGuide"]>["hours"]>;
export type VisitSeason = VisitHours["seasons"][number];

const DAY_MS = 86_400_000;
const isoDay = (day: number) => new Date(day).toISOString().slice(0, 10);

/** The hours of a day given as UTC midnight, or null when nobody has published any for it. */
export function seasonOn({ seasons }: VisitHours, day: number): VisitSeason | null {
  const on = isoDay(day).slice(5);
  return seasons.find(({ from, to }) => (from <= to ? from <= on && on <= to : from <= on || on <= to)) ?? null;
}

export function isClosedOn({ closedOn }: VisitHours, day: number): boolean {
  const on = isoDay(day);
  return Boolean(closedOn?.some((closed) => closed === on || closed === on.slice(5)));
}

export type Door =
  | { now: "early" | "shut"; opens: string }
  | { now: "open"; until: string; lastEntry: boolean }
  /** People inside can stay, but nobody gets in any more. */
  | { now: "late" }
  /** Closed, and the hours of tomorrow are not published. */
  | { now: "closed" };

/** Whether one can get in at that local time, or null when the hours of today are not published. */
export function doorAt(hours: VisitHours, today: number, time: string): Door | null {
  const season = seasonOn(hours, today);
  if (!season) return null;
  const closed = isClosedOn(hours, today);
  if (!closed && time < season.open) return { now: "early", opens: season.open };
  const last = season.lastEntry ?? season.close;
  if (!closed && time < last) return { now: "open", until: last, lastEntry: season.lastEntry !== undefined };
  if (!closed && time < season.close) return { now: "late" };
  const tomorrow = today + DAY_MS;
  const next = isClosedOn(hours, tomorrow) ? null : seasonOn(hours, tomorrow);
  return next ? { now: "shut", opens: next.open } : { now: "closed" };
}

/** 1 is Monday, 7 is Sunday. */
export function weekdayOf(day: number): number {
  return new Date(day).getUTCDay() || 7;
}

export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** "07:30" as people write it. */
export const clockTime = (time: string) => time.replace(/^0/u, "");
