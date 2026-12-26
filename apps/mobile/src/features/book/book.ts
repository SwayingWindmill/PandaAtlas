// The 图鉴 as a personal life list: every panda a fan has met, in the two ways the app knows —
// 见过 (marked in person) and 认出 (picked out in 每日一猫 or 认脸) — plus the places they have
// been (去过). Each base counts the living pandas whose home it is.
// Pure functions over API data, so the screen stays a view and the rules are unit tested.

export type Game = "daily_panda" | "guess_panda";

export interface GameEntry {
  pandaId: string;
  firstGame: Game;
  firstMetAt: string;
  timesMet: number;
}

export interface SeenEntry {
  pandaId: string;
  seenOn?: string | null;
  placeId?: string | null;
  firstSeenAt: string;
}

export interface LifeEntry {
  pandaId: string;
  /** Its place in the list, in the order the fan first met each panda: No.1 is the first. */
  number: number;
  /** The first time the fan met it either way (a date or an ISO date-time). */
  firstOn: string;
  seen: { on: string; placeId: string | null } | null;
  recognized: { game: Game; on: string; times: number } | null;
}

export interface LifeList {
  /** Newest first. */
  entries: LifeEntry[];
  seenCount: number;
  recognizedCount: number;
}

/** The date where the fan is, of a date or a date-time. */
function day(value: string): string {
  if (value.length <= 10) return value;
  const at = new Date(value);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
}

export function buildLifeList(games: GameEntry[], seen: SeenEntry[]): LifeList {
  const byPanda = new Map<string, Omit<LifeEntry, "number" | "firstOn">>();
  const entry = (pandaId: string) => {
    const current = byPanda.get(pandaId) ?? { pandaId, seen: null, recognized: null };
    byPanda.set(pandaId, current);
    return current;
  };
  for (const item of games) {
    entry(item.pandaId).recognized = { game: item.firstGame, on: item.firstMetAt, times: Math.max(1, item.timesMet) };
  }
  for (const item of seen) {
    entry(item.pandaId).seen = { on: item.seenOn ?? item.firstSeenAt, placeId: item.placeId ?? null };
  }

  const dated = [...byPanda.values()].map((item) => {
    const days = [item.seen?.on, item.recognized?.on].filter((value): value is string => Boolean(value)).map(day);
    return { ...item, firstOn: days.sort()[0]! };
  });
  // Oldest first to number them, ties broken by id so the numbers never shuffle between loads.
  dated.sort((a, b) => a.firstOn.localeCompare(b.firstOn) || a.pandaId.localeCompare(b.pandaId));
  const entries = dated.map((item, index) => ({ ...item, number: index + 1 })).reverse();

  return {
    entries,
    seenCount: entries.filter((item) => item.seen).length,
    recognizedCount: entries.filter((item) => item.recognized).length,
  };
}

export interface Group {
  key: string;
  title: string;
  /** Where the row opens: a place slug, or the slug of a panda whose family page it is. */
  slug: string | null;
  members: string[];
  known: number;
  /** The last day the fan went there, for a base. */
  visitedOn: string | null;
}
