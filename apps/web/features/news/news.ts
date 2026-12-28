import type { components } from "@zhipanda/api-client";

import type { PhotoFocus } from "@zhipanda/my-panda";

import type { NamedFace } from "@/features/panda-index/named-faces";

type Schemas = components["schemas"];
export type NewsEntry = Schemas["PandaNewsItemDto"];
export type LifeEvent = Schemas["PublicLifeEventSummaryDto"];

/** What the visitor can ask for: who came home, who moved, who met visitors for the first time. */
export const NEWS_KINDS = ["home", "move", "debut"] as const;
export type NewsKind = (typeof NEWS_KINDS)[number];

export interface NewsPhoto {
  url: string;
  /** Who is in it. */
  name: string;
  credit: string;
}

export interface News {
  id: string;
  on: string;
  title: string;
  line: string;
  /** The entry was written in Chinese only. */
  inChinese: boolean;
  ongoing: boolean;
  count: { label: string; since: string; days: number | null } | null;
  kinds: NewsKind[];
  pandas: [NamedFace, ...NamedFace[]];
  /** Taken that day. */
  photos: NewsPhoto[];
  /** A photo of one of them from another day, good enough to be shown large. */
  still: (NewsPhoto & { focus: PhotoFocus | null }) | null;
  source: { url: string; publisher: string } | null;
}

const DAY_MS = 86_400_000;
/** How long something is shown as going on when nobody said how long it takes. */
const A_WHILE = 30;
/** An arrival is often written down a day or two after the flight. */
const SAME_THING = 3;

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Which day of it today is, while that is worth counting. */
export function tallyOf(count: News["count"], today: string): { day: number; days: number | null } | null {
  if (!count) return null;
  const day = daysBetween(count.since, today) + 1;
  return day >= 1 && day <= (count.days ?? A_WHILE) ? { day, days: count.days } : null;
}

/** It goes on, as far as anybody said. */
export function isHappening({ ongoing, count, on }: Pick<News, "ongoing" | "count" | "on">, today: string): boolean {
  const since = count?.since ?? on;
  return ongoing && daysBetween(since, today) >= 0 && daysBetween(since, today) < (count?.days ?? A_WHILE);
}

/** A flight home and the move into the base are often written down apart. */
const MOVES = new Set(["return", "arrival", "transfer"]);

const KIND_OF: Readonly<Record<string, NewsKind>> = { return: "home", transfer: "move", arrival: "move", public_debut: "debut" };

export const kindsOf = (events: readonly Pick<LifeEvent, "eventType">[]): NewsKind[] =>
  NEWS_KINDS.filter((kind) => events.some((event) => KIND_OF[event.eventType] === kind));

/** The events that tell the same story as an entry: one of its pandas, at most a few days away. */
export function eventsBehind(entry: { pandaIds: readonly string[]; on: string }, events: readonly LifeEvent[]): LifeEvent[] {
  return events.filter((event) => event.occurredOn
    && Math.abs(daysBetween(entry.on, event.occurredOn)) <= SAME_THING
    && event.participantIds.some((id) => entry.pandaIds.includes(id)));
}

const TOLD = new Set(["birth", "arrival", "transfer", "return", "public_debut", "naming", "death"]);

/** "return" also names a trip back to the base from another zoo in China, which is a move. */
export const typeAmong = (inChina: ReadonlySet<string>) => ({ eventType, fromPlaceId }: Pick<LifeEvent, "eventType" | "fromPlaceId">) =>
  eventType === "return" && fromPlaceId && inChina.has(fromPlaceId) ? "transfer" : eventType;

export interface EventGroup {
  type: string;
  on: string;
  from: string | null;
  to: string | null;
  pandaIds: string[];
  sourceId: string | null;
}

/** What happened to pandas from one day to another, with those that did the same thing on the same day together. */
export function groupEvents(events: readonly LifeEvent[], from: string, to: string, typeOf = (event: LifeEvent) => event.eventType): EventGroup[] {
  const groups = new Map<string, EventGroup>();
  for (const event of events) {
    const on = event.occurredOn;
    if (!on || event.occurredPrecision !== "day" || event.eventStatus !== "completed" || !TOLD.has(typeOf(event)) || on < from || on > to) continue;
    const type = typeOf(event);
    const key = [type, on, event.fromPlaceId, event.toPlaceId].join(" ");
    const group = groups.get(key) ?? { type, on, from: event.fromPlaceId ?? null, to: event.toPlaceId ?? null, pandaIds: [], sourceId: event.sourceIds[0] ?? null };
    group.pandaIds = [...new Set([...group.pandaIds, ...event.participantIds])];
    groups.set(key, group);
  }
  const all = [...groups.values()];
  const home = all.filter((group) => group.type === "return");
  return all.filter((group) => group.type === "return" || !MOVES.has(group.type)
    || !home.some((other) => other.on === group.on && group.pandaIds.every((id) => other.pandaIds.includes(id))));
}

/** The latest first, by month. */
export function byMonth<N extends Pick<News, "on">>(news: readonly N[]): Array<{ month: string; news: N[] }> {
  const months = new Map<string, N[]>();
  for (const item of [...news].sort((left, right) => right.on.localeCompare(left.on))) {
    const month = item.on.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), item]);
  }
  return [...months].map(([month, items]) => ({ month, news: items }));
}
