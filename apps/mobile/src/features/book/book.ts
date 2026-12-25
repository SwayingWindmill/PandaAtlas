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

/** The account's records with those still only on this phone: signing in does not upload a face named before it. */
export function mergeGames(account: readonly GameEntry[], device: readonly GameEntry[]): GameEntry[] {
  const merged = new Map(account.map((entry) => [entry.pandaId, entry]));
  for (const entry of device) {
    const same = merged.get(entry.pandaId);
    const first = same && day(same.firstMetAt) <= day(entry.firstMetAt) ? same : entry;
    merged.set(entry.pandaId, { ...first, timesMet: entry.timesMet + (same?.timesMet ?? 0) });
  }
  return [...merged.values()];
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

/** "8月14日" for a date or date-time. */
export function monthDay(value: string): string {
  const [, month, date] = day(value).split("-");
  return `${Number(month)}月${Number(date)}日`;
}

const GAME_LABEL: Record<Game, string> = { daily_panda: "每日一猫", guess_panda: "认脸时" };

/**
 * The line under a panda's name: each way the fan met it, oldest first, with the day and, for a
 * 见过, the place. "6月1日每日一猫认出，遇到 3 次　8月14日在史密森国家动物园见过"
 */
export function entryDetail(entry: LifeEntry, placeName: (placeId: string) => string | null): string {
  const parts: { on: string; text: string }[] = [];
  if (entry.seen) {
    const where = entry.seen.placeId ? placeName(entry.seen.placeId) : null;
    parts.push({ on: day(entry.seen.on), text: `${monthDay(entry.seen.on)}${where ? `在${where}` : ""}见过` });
  }
  if (entry.recognized) {
    const { game, on, times } = entry.recognized;
    parts.push({ on: day(on), text: `${monthDay(on)}${GAME_LABEL[game]}认出${times > 1 ? `，遇到 ${times} 次` : ""}` });
  }
  return parts
    .sort((a, b) => a.on.localeCompare(b.on))
    .map((part) => part.text)
    .join("　");
}

export type Filter = "all" | "seen" | "recognized";

export function filterEntries(entries: LifeEntry[], filter: Filter): LifeEntry[] {
  if (filter === "all") return entries;
  return entries.filter((entry) => (filter === "seen" ? entry.seen : entry.recognized));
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

interface PlaceLike {
  slug: string;
  placeType: string;
  name: string | null;
}

/**
 * One group per base that has pandas living there now, and one per place the fan has been to,
 * even if no panda lives there any more. Bases the fan knows a panda at or has been to come first.
 */
export function baseGroups(
  residents: { id: string; placeId: string | null }[],
  places: Map<string, PlaceLike>,
  known: Set<string>,
  visits: { placeId: string; visitedOn: string }[],
): Group[] {
  const members = new Map<string, string[]>();
  for (const panda of residents) {
    const place = panda.placeId ? places.get(panda.placeId) : undefined;
    if (!panda.placeId || !place || place.placeType !== "facility") continue;
    members.set(panda.placeId, [...(members.get(panda.placeId) ?? []), panda.id]);
  }
  const lastVisit = new Map<string, string>();
  for (const visit of visits) {
    if ((lastVisit.get(visit.placeId) ?? "") < visit.visitedOn) lastVisit.set(visit.placeId, visit.visitedOn);
  }
  const ids = new Set([...members.keys(), ...lastVisit.keys()]);
  const groups = [...ids].flatMap((placeId): Group[] => {
    const place = places.get(placeId);
    if (!place?.name) return [];
    const pandas = members.get(placeId) ?? [];
    return [
      {
        key: placeId,
        title: place.name,
        slug: place.slug,
        members: pandas,
        known: pandas.filter((id) => known.has(id)).length,
        visitedOn: lastVisit.get(placeId) ?? null,
      },
    ];
  });
  return sortGroups(groups);
}

function sortGroups(groups: Group[]): Group[] {
  const started = (group: Group) => Number(group.known > 0 || group.visitedOn !== null);
  return groups.sort(
    (a, b) =>
      started(b) - started(a) ||
      b.known / Math.max(1, b.members.length) - a.known / Math.max(1, a.members.length) ||
      b.members.length - a.members.length ||
      a.title.localeCompare(b.title, "zh-CN"),
  );
}

/** The started base with the fewest pandas left to know, or null. */
export function nearlyKnown(groups: readonly Group[]): Group | null {
  const left = (group: Group) => group.members.length - group.known;
  return groups.filter((group) => group.known > 0 && left(group) > 0).sort((a, b) => left(a) - left(b) || b.known - a.known)[0] ?? null;
}

/** What stands under a face on the wall: the way the fan met it, or the day in a view of only one way. */
export function wallNote(entry: LifeEntry, filter: Filter, thisYear: string): string {
  const met = filter === "recognized" ? entry.recognized : filter === "seen" ? entry.seen : null;
  if (!met) return entry.seen ? "见过" : "认出";
  const [year] = day(met.on).split("-");
  return year === thisYear ? monthDay(met.on) : `${year}年${monthDay(met.on)}`;
}
