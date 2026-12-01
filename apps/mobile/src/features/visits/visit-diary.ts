import type { SeenEntry } from "@/features/engagement/seen";
import type { PandaListItem } from "@/features/pandas/pandas";
import type { Visit } from "@/features/visits/visits";

const DAY_MS = 86_400_000;
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseUtcDayMs(day: string): number | null {
  const match = DAY_PATTERN.exec(day);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const ms = Date.UTC(year, month - 1, date);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) {
    return null;
  }
  return ms;
}

/** Clamps a YYYY-MM-DD visit date so it never goes past `today` (falls back to `today` when malformed). */
export function clampVisitDate(day: string, today: string): string {
  if (parseUtcDayMs(day) === null) return today;
  return day > today ? today : day;
}

/** Shifts a YYYY-MM-DD visit date by `delta` days while keeping it clamped on or before `today`. */
export function shiftVisitDate(day: string, delta: number, today: string): string {
  const base = clampVisitDate(day, today);
  const ms = parseUtcDayMs(base);
  if (ms === null) return today;
  const shifted = new Date(ms + delta * DAY_MS).toISOString().slice(0, 10);
  return clampVisitDate(shifted, today);
}

export interface YearVisitGroup {
  year: string;
  visits: Visit[];
}

/**
 * Matches pandas marked `见过` on the same calendar day as a visit and at the same place.
 * Falls back to the panda's current `placeId` only for legacy seen entries lacking `placeId`.
 */
export function matchSeenPandasForVisit(
  visit: Pick<Visit, "placeId" | "visitedOn">,
  seenEntries: readonly SeenEntry[],
  pandaIndexById: ReadonlyMap<string, PandaListItem>,
): PandaListItem[] {
  const seenIds = new Set<string>();
  const matched: PandaListItem[] = [];
  for (const entry of seenEntries) {
    if (!entry.seenOn || entry.seenOn !== visit.visitedOn) continue;
    if (seenIds.has(entry.pandaId)) continue;
    const panda = pandaIndexById.get(entry.pandaId);
    if (!panda) continue;
    const matchesPlace = entry.placeId === visit.placeId || (!entry.placeId && panda.placeId === visit.placeId);
    if (!matchesPlace) continue;
    seenIds.add(entry.pandaId);
    matched.push(panda);
  }
  return matched;
}

/** Groups visits by year (newest year first, newest visit first inside each year). */
export function groupVisitsByYear(visits: readonly Visit[]): YearVisitGroup[] {
  const sorted = [...visits].sort(
    (a, b) => b.visitedOn.localeCompare(a.visitedOn) || b.createdAt.localeCompare(a.createdAt),
  );
  const groups = new Map<string, Visit[]>();
  for (const visit of sorted) {
    const year = visit.visitedOn.slice(0, 4);
    const current = groups.get(year);
    if (current) current.push(visit);
    else groups.set(year, [visit]);
  }
  return [...groups.entries()]
    .map(([year, items]) => ({ year, visits: items }))
    .sort((a, b) => b.year.localeCompare(a.year));
}
