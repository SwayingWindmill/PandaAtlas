

// 里程碑: the days worth marking, kept the way birders keep "every 100th species"
// (x.com/guttenbirder22/status/2087681112722313724), and never the way Goodreads tells a reader they are
// "behind" (x.com/AdvancedLena/status/1477034223810846721). So there is no goal, no deadline, no streak and no
// ranking against anyone: only what already happened, counted from the fan's own records, and for a panda
// only what its published record says (a birth date, a parent link) with the sources that record carries.
// Pure rules; the screens and loaders are elsewhere.

/**
 * Where the counts that make a milestone live, in one place because they are a judgement call that may
 * change. The 图鉴 numbers each panda the fan has 认出 or 见过 (No.1 is the first); a visit counts the times
 * the fan has been to the same place.
 */
export const MILESTONE_CONFIG = {
  /** The Nth panda in the 图鉴 that is a milestone. */
  pandas: [1, 10, 50, 100, 200],
  /** The Nth visit to one place that is a milestone: the first time, the first time back, then a few more. */
  visits: [2, 5, 10, 20],
  /** Days after birth for 满百天. */
  hundredDays: 100,
} as const;

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function isDay(value: string | null | undefined): value is string {
  return Boolean(value && DAY.test(value));
}

/** The same day `months` later; a day the month does not have falls on its last day (1月31日 → 2月28日). */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** A panda's first days, as zoos announce them: 满月 a month after the birth, 满百天 100 days after. */
export type CubDay = "month" | "hundred";

export const CUB_DAY_TEXT: Record<CubDay, string> = { month: "满月", hundred: "满百天" };

/** Which first day `today` is for a panda born on `birthDate`, or null. Needs the day of birth. */
export function cubDayOn(birthDate: string | null | undefined, today: string): CubDay | null {
  if (!isDay(birthDate)) return null;
  if (addMonths(birthDate, 1) === today) return "month";
  if (addDays(birthDate, MILESTONE_CONFIG.hundredDays) === today) return "hundred";
  return null;
}

export interface MilestoneVisit {
  checkinId: string;
  placeId: string;
  visitedOn: string;
  createdAt?: string;
}

/**
 * The numbers each visit has at its place, by check-in id: oldest first, the same day's visits in the order
 * they were recorded, so the numbers never shuffle between loads.
 */
export function visitNumbers(visits: MilestoneVisit[]): Map<string, number> {
  const byPlace = new Map<string, MilestoneVisit[]>();
  for (const visit of visits) byPlace.set(visit.placeId, [...(byPlace.get(visit.placeId) ?? []), visit]);
  const numbers = new Map<string, number>();
  for (const list of byPlace.values()) {
    list
      .slice()
      .sort(
        (a, b) =>
          a.visitedOn.localeCompare(b.visitedOn) ||
          (a.createdAt ?? "").localeCompare(b.createdAt ?? "") ||
          a.checkinId.localeCompare(b.checkinId),
      )
      .forEach((visit, index) => numbers.set(visit.checkinId, index + 1));
  }
  return numbers;
}
