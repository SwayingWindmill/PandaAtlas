import { type PandaActivity, daysUntilBirthday, dayOfLife, fullDate, likelyActivity, localDay, localTime, yearsOld } from "@zhipanda/my-panda";
import { shuffled } from "@zhipanda/my-panda/questions";

import { localToday } from "@/features/engagement/seen";
import { addDays } from "@/features/milestones/milestones";
import { type News, isAbout, tallyOf } from "@/features/news/news";
import { DOING } from "@/features/roster/places";
import type { Panda } from "@/features/roster/roster";

import { type Asks, OPENS } from "./tile";

/** What a picture shows. The same words always make the same picture, so it is drawn once. */
export type Picture =
  | { kind: "named"; panda: Pick<Panda, "id" | "slug" | "name">; word: string; tone: "name" | "number" | "birthday"; line: string; icon?: "twig" | "moon" | "paw"; more?: string; asleep?: boolean }
  | { kind: "awake"; pandas: { panda: Pick<Panda, "id" | "slug" | "name">; activity: PandaActivity | null }[] }
  | { kind: "ask"; options: string[]; name: string; out: string[]; names: string[] }
  | { kind: "who"; slug: string }
  /** The two patches alone, for the lock screen. */
  | { kind: "eyes" };

export interface Moment {
  at: number;
  /** By what a widget adds to the name of its size: nothing, or the choices made. */
  pictures: Readonly<Record<string, Picture>>;
  said: string;
  to: string;
  words?: readonly [line: string, large: string];
  asks?: Asks;
}

const HALF_HOUR = 1_800_000;
/** From here on, the days to a birthday are counted. */
const SOON = 30;
/** For as long as this, what happened is told under the name. */
const FRESH = 14;
const HOME_TIME = "Asia/Shanghai";

const short = ({ id, slug, name }: Pick<Panda, "id" | "slug" | "name">) => ({ id, slug, name });
const doing = (at: number, timeZone: string) => likelyActivity(localTime(new Date(at), timeZone));

/** What a widget needs to know for some days. A fan who does not open the app for longer gets a picture that is always true. */
interface Span { now: number; days: number }

/** Every half hour from now on; the first is now. */
function halfHours({ now, days }: Span): number[] {
  const first = Math.floor(now / HALF_HOUR) * HALF_HOUR;
  return Array.from({ length: days * 48 }, (_, index) => first + index * HALF_HOUR);
}

/** When a day begins where the fan is. */
function midnight(day: string): number {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return new Date(year, month - 1, date).getTime();
}

/** Leaves out the moments that show the same as the one before. */
function changes(moments: readonly Moment[]): Moment[] {
  const shown = (moment: Moment | undefined) => moment && JSON.stringify([moment.pictures, moment.words]);
  return moments.filter((moment, index) => shown(moment) !== shown(moments[index - 1]));
}

function mineAt(panda: Panda, news: readonly News[], at: number): Moment {
  const { slug, name, home } = panda;
  const timeZone = home?.timeZone ?? HOME_TIME;
  const day = localDay(new Date(at), timeZone);
  const here = localToday(new Date(at));
  const born = fullDate(panda.birthDate);
  const left = born ? daysUntilBirthday(born, day) : null;
  const age = born && left !== null ? yearsOld(born, day + left * 86_400_000) : 0;
  const told = news.filter((one) => isAbout(one, slug));
  const counted = told.map((one) => ({ one, tally: tallyOf(one, here) })).find(({ tally }) => tally !== null);
  const fresh = told.find(({ happenedOn }) => happenedOn <= here && here <= addDays(happenedOn, FRESH));
  // Without a home, nobody knows what time it is there.
  const activity = home?.timeZone ? doing(at, timeZone) : null;
  const common = { kind: "named", panda: short(panda) } as const;
  const birthday = left === null || age < 1 ? null : left === 0 ? `满 ${age} 岁` : `还有 ${left} 天`;
  const words = counted?.tally
    ? ([`${name}${counted.one.count!.label}`, `第 ${counted.tally.day} 天`] as const)
    : birthday
      ? ([left === 0 ? `今天${name}` : `离${name}的生日`, birthday] as const)
      : ([name, activity ? DOING[activity] : "看看它"] as const);
  const moment = (picture: Picture & { kind: "named" }): Moment => ({
    at,
    pictures: { "": picture },
    said: picture.word === name ? `${name}，${picture.line}` : picture.tone === "number" && counted?.tally ? picture.line : `${picture.word}${picture.line}`,
    to: `${OPENS}/pandas/${slug}`,
    words,
  });

  if (left === 0 && age > 0) return moment({ ...common, word: `${age}岁`, tone: "birthday", line: `今天是${name}的生日`, more: `来到世上第 ${dayOfLife(born!, day)} 天` });
  const more = birthday ? `离生日${birthday}` : undefined;
  if (activity === "resting") return moment({ ...common, word: name, tone: "name", line: DOING.resting, icon: "moon", asleep: true, more });
  if (counted?.tally) return moment({ ...common, word: String(counted.tally.day), tone: "number", line: `${name}${counted.tally.said}`, more: counted.one.title });
  if (left !== null && age > 0 && left <= SOON) return moment({ ...common, word: String(left), tone: "number", line: `天后，${name}过生日`, more: `这次满 ${age} 岁` });
  if (fresh) return moment({ ...common, word: name, tone: "name", line: fresh.title, more });
  return moment({ ...common, word: name, tone: "name", line: activity ? DOING[activity] : "看看它的故事", icon: activity ? "twig" : undefined, more });
}

/** Nothing but who it is. */
export function stillMoment({ id, slug, name }: Pick<Panda, "id" | "slug" | "name">, at: number): Moment {
  const line = "点一下，看看它";
  return { at, pictures: { "": { kind: "named", panda: { id, slug, name }, word: name, tone: "name", line } }, said: `${name}，${line}`, to: `${OPENS}/pandas/${slug}`, words: [name, line] };
}

/** What the widget of the fan's own panda shows over the next days. */
export function mineMoments(panda: Panda, news: readonly News[], span: Span): Moment[] {
  const times = halfHours(span);
  return [...changes(times.map((at) => mineAt(panda, news, at))), stillMoment(panda, times.at(-1)! + HALF_HOUR)];
}

/** For a fan without a panda of their own: the one that comes to meet them on the first page of the app that day. */
export function strangerMoments(roster: readonly Panda[], large: (panda: Panda) => boolean, { now, days }: Span): Moment[] {
  const able = roster.filter((panda) => panda.home && large(panda));
  const today = localToday(new Date(now));
  return Array.from({ length: days }, (_, index) => addDays(today, index)).flatMap((day): Moment[] => {
    const panda = shuffled(able, day)[0];
    if (!panda) return [];
    const { name } = panda;
    return [{ at: midnight(day), pictures: { "": { kind: "named", panda: short(panda), word: name, tone: "name", line: "做我的熊猫", icon: "paw" } }, said: `今天来见你的是${name}。点一下，挑一只做你的熊猫`, to: `${OPENS}/choose`, words: ["今天来见你的是", name] }];
  });
}

/** Four pandas, those a fan follows first, then others from as many clocks as there are. */
export function watched(roster: readonly Panda[], followed: ReadonlySet<string>, mine: string | undefined, faced: (panda: Panda) => boolean): Panda[] {
  const able = shuffled(roster.filter((panda) => panda.id !== mine && panda.home?.timeZone && faced(panda)), "who is up");
  const chosen = able.filter(({ id }) => followed.has(id)).slice(0, 4);
  const clocks = new Set(chosen.map(({ home }) => home!.timeZone));
  for (const fresh of [true, false]) {
    for (const panda of able) {
      if (chosen.length === 4) return chosen;
      if (chosen.includes(panda) || clocks.has(panda.home!.timeZone) === fresh) continue;
      chosen.push(panda);
      clocks.add(panda.home!.timeZone);
    }
  }
  return chosen;
}

/** Who is awake over the next days. */
export function awakeMoments(pandas: readonly Panda[], span: Span): Moment[] {
  if (pandas.length === 0) return [];
  const times = halfHours(span);
  const to = `${OPENS}/pandas`;
  const moments = times.map((at): Moment => {
    const shown = pandas.map((panda) => ({ panda: short(panda), activity: doing(at, panda.home!.timeZone!) }));
    return { at, pictures: { "": { kind: "awake", pandas: shown } }, said: shown.map(({ panda, activity }) => `${panda.name}${DOING[activity]}`).join("，"), to };
  });
  const names = pandas.map(({ name }) => name).join("、");
  return [...changes(moments), { at: times.at(-1)! + HALF_HOUR, pictures: { "": { kind: "awake", pandas: pandas.map((panda) => ({ panda: short(panda), activity: null })) } }, said: `${names}，点一下看它们在做什么`, to }];
}

/** The choices that can have been wrong, by what they add to the name of the picture. */
const WRONG = (right: number): number[][] => {
  const [a, b] = [0, 1, 2].filter((index) => index !== right) as [number, number];
  return [[], [a], [b], [a, b]];
};

/** One question a day: which of three photos is this panda. */
export function askMoments(pandas: readonly Panda[], { now, days }: Span): Moment[] {
  const names = new Map(pandas.map((panda) => [panda.name, panda]));
  const able = [...names.values()].sort((a, b) => a.id.localeCompare(b.id));
  if (able.length < 3) return [];
  const today = localToday(new Date(now));
  const moments = Array.from({ length: days }, (_, index): Moment => {
    const day = addDays(today, index);
    const three = shuffled(able, `widget ${day}`).slice(0, 3);
    const right = Number(day.slice(-2)) % 3;
    const answer = three[right]!;
    const slugs = three.map(({ slug }) => slug);
    const pictures: Record<string, Picture> = Object.fromEntries(
      WRONG(right).map((wrong) => [wrong.join(""), { kind: "ask", options: slugs, name: answer.name, out: wrong.map((one) => slugs[one]!), names: wrong.map((one) => three[one]!.name) }]),
    );
    pictures["Right"] = { kind: "named", panda: short(answer), word: answer.name, tone: "name", line: "答对了，明天再来一题" };
    pictures["Who"] = { kind: "who", slug: answer.slug };
    return { at: midnight(day), pictures, said: `哪只是${answer.name}？`, to: `${OPENS}/guess`, asks: { id: [day, ...slugs].join(" "), right, name: answer.name, slug: answer.slug } };
  });
  const first = able[0]!;
  const still: Picture = { kind: "named", panda: short(first), word: first.name, tone: "name", line: "点一下，接着认" };
  return [...moments, { at: midnight(addDays(today, days)), pictures: { "": still, Who: still }, said: "点一下，接着认熊猫", to: `${OPENS}/guess` }];
}
