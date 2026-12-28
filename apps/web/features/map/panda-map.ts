import type { PhotoFocus } from "@zhipanda/my-panda";
import type { EarthPoint } from "@zhipanda/world-map";

export interface MapFace {
  slug: string;
  name: string;
  photo: string | null;
  focus: PhotoFocus | null;
}

export interface MapHome {
  slug: string;
  name: string;
  /** The one word beside it on the map. */
  mark: string;
  position: EarthPoint;
  timeZone: string | null;
  /** Drawn on the map of China. */
  near: boolean;
  count: number;
  /** The best known first, no more than a card shows. */
  residents: MapFace[];
  /** A large photo of one of them. */
  lead: (MapFace & { photo: string; credit: string | null }) | null;
}

export interface MoveEnd {
  /** With its country, when that is not China. */
  name: string;
  position: EarthPoint;
  near: boolean;
}

export interface PandaMove {
  /** The day they arrived. */
  on: string;
  pandas: MapFace[];
  from: MoveEnd | null;
  to: MoveEnd;
}

export interface PandaMapData {
  homes: MapHome[];
  moves: PandaMove[];
  /** Whether the moves are those of this calendar year, and not of the past twelve months. */
  thisYear: boolean;
}

/** What the map of China and its surroundings shows. */
const ON_CHINA_MAP = new Set(["CN", "HK", "MO", "TW"]);
export const onChinaMap = (countryCode: string | null | undefined) => ON_CHINA_MAP.has(countryCode ?? "");

interface MoveEvent {
  eventType: string;
  eventStatus: string;
  occurredOn?: string | null;
  fromPlaceId?: string | null;
  toPlaceId?: string | null;
  participantIds: readonly string[];
}

export interface MoveRecord {
  on: string;
  from: string | null;
  to: string;
  pandaIds: string[];
}

const MOVES = new Set(["arrival", "return", "transfer"]);
/** Fewer than this and a new year has only just begun. */
const ENOUGH = 4;

/** Arrivals at a new home, the latest first. Pandas that travelled together are one move. */
export function findMoves(events: readonly MoveEvent[], today: string): { moves: MoveRecord[]; thisYear: boolean } {
  const byTrip = new Map<string, MoveRecord>();
  for (const { eventType, eventStatus, occurredOn, fromPlaceId, toPlaceId, participantIds } of events) {
    if (!MOVES.has(eventType) || eventStatus !== "completed" || !toPlaceId || fromPlaceId === toPlaceId) continue;
    if (!occurredOn || !/^\d{4}-\d{2}-\d{2}$/u.test(occurredOn) || occurredOn > today) continue;
    const key = [occurredOn, fromPlaceId, toPlaceId].join();
    const move = byTrip.get(key) ?? { on: occurredOn, from: fromPlaceId ?? null, to: toPlaceId, pandaIds: [] };
    byTrip.set(key, move);
    for (const id of participantIds) if (!move.pandaIds.includes(id)) move.pandaIds.push(id);
  }
  const all = [...byTrip.values()].sort((left, right) => right.on.localeCompare(left.on));
  const year = Number(today.slice(0, 4));
  const thisYear = all.filter((move) => move.on >= `${year}-01-01`);
  if (thisYear.length >= ENOUGH) return { moves: thisYear, thisYear: true };
  return { moves: all.filter((move) => move.on > `${year - 1}${today.slice(4)}`), thisYear: false };
}
