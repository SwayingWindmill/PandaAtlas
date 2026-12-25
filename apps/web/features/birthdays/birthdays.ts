import { pandaName } from "@/features/my-panda/panda-card";
import { daysUntilBirthday, fullDate } from "@/lib/my-panda/panda-day";
import type { PublicLocale } from "@/lib/locales";
import type { PandaDetail, PandaStatus } from "@/lib/types";

export interface BirthdayPanda {
  slug: string;
  name: string;
  status: PandaStatus;
  /** The year of birth. */
  year: number;
}

/** Pandas by the day of the year they were born, keyed MM-DD. */
export type Birthdays = Readonly<Record<string, readonly BirthdayPanda[]>>;

export interface UpcomingBirthday {
  key: string;
  daysLeft: number;
  pandas: Array<BirthdayPanda & { turning: number }>;
}

const DAY_MS = 86_400_000;
// A leap year, so 29 February has its own place in the year.
const RING_YEAR = 2024;
export const RING_DAYS = 366;

export function birthdaysByDay(pandas: ReadonlyArray<Pick<PandaDetail, "slug" | "name_zh" | "name_en" | "status" | "birth_date">>, locale: PublicLocale): Birthdays {
  const days: Record<string, BirthdayPanda[]> = {};
  for (const panda of pandas) {
    const birthDate = fullDate(panda.birth_date);
    if (!birthDate) continue;
    (days[birthDate.slice(5)] ??= []).push({
      slug: panda.slug,
      name: pandaName(panda, locale),
      status: panda.status,
      year: Number(birthDate.slice(0, 4)),
    });
  }
  return days;
}

export function dayKey(month: number, day: number): string {
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The key of a day given as UTC midnight. */
export function dayKeyOf(day: number): string {
  return new Date(day).toISOString().slice(5, 10);
}

export function daysInMonth(month: number): number {
  return new Date(Date.UTC(RING_YEAR, month, 0)).getUTCDate();
}

/** The month and day of a MM-DD key, or null when it names no day of the year. */
export function parseDayKey(key: string): { month: number; day: number } | null {
  const match = /^(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(month) ? { month, day } : null;
}

export function dayOfYear(key: string): number {
  return Math.round((Date.UTC(RING_YEAR, Number(key.slice(0, 2)) - 1, Number(key.slice(3))) - Date.UTC(RING_YEAR, 0, 1)) / DAY_MS);
}

/** Days between two birthdays, the short way round the year. */
export function daysApart(left: string, right: string): number {
  const distance = Math.abs(dayOfYear(left) - dayOfYear(right));
  return Math.min(distance, RING_DAYS - distance);
}

export function closestBirthday(birthdays: Birthdays, key: string): string | null {
  return Object.keys(birthdays).reduce<string | null>(
    (best, other) => (best === null || daysApart(other, key) < daysApart(best, key) ? other : best),
    null,
  );
}

/** The next day of the year with a birthday on it, after the last one the first again. */
export function followingBirthday(birthdays: Birthdays, key: string): string | null {
  const keys = Object.keys(birthdays).sort();
  return keys.find((other) => other > key) ?? keys[0] ?? null;
}

/** Only pandas known to be alive have a birthday to look forward to. */
export function upcomingBirthdays(birthdays: Birthdays, today: number, count: number): UpcomingBirthday[] {
  return Object.entries(birthdays)
    .flatMap(([key, born]) => {
      const alive = born.filter((panda) => panda.status === "alive");
      if (!alive.length) return [];
      const daysLeft = daysUntilBirthday(`${RING_YEAR}-${key}`, today);
      const year = new Date(today + daysLeft * DAY_MS).getUTCFullYear();
      return [{ key, daysLeft, pandas: alive.map((panda) => ({ ...panda, turning: year - panda.year })) }];
    })
    .sort((left, right) => left.daysLeft - right.daysLeft)
    .slice(0, count);
}

/** How many birthdays fall in one month, out of all known ones. */
export function monthCount(birthdays: Birthdays, month: number): number {
  return Object.entries(birthdays).reduce((sum, [key, born]) => (Number(key.slice(0, 2)) === month ? sum + born.length : sum), 0);
}

export function birthdayCount(birthdays: Birthdays): number {
  return Object.values(birthdays).reduce((sum, born) => sum + born.length, 0);
}

// The ring: the year as a circle, one mark per panda, stacked outwards on a shared day.
export const RING_EDGE = 345;
const INNER_RADIUS = 178;
const MARK_LENGTH = 8;
const MARK_STEP = 13;

export function ringMarks(key: string, count: number): string {
  const angle = (dayOfYear(key) / RING_DAYS) * 2 * Math.PI;
  const at = (radius: number) => `${(radius * Math.sin(angle)).toFixed(1)} ${(-radius * Math.cos(angle)).toFixed(1)}`;
  // A crowded day packs its marks closer, so the outermost one stays inside the drawing.
  const step = Math.min(MARK_STEP, (RING_EDGE - 5 - MARK_LENGTH - INNER_RADIUS) / Math.max(count - 1, 1));
  return Array.from({ length: count }, (_, index) => {
    const start = INNER_RADIUS + index * step;
    return `M${at(start)}L${at(start + MARK_LENGTH)}`;
  }).join("");
}

export function ringPath(birthdays: Birthdays): string {
  return Object.entries(birthdays).map(([key, born]) => ringMarks(key, born.length)).join("");
}
