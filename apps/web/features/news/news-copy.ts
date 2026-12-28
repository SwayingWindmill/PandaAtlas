import type { PublicLocale } from "@/lib/locales";

import type { NewsKind } from "./news";

/** "睿宝和辉宝"; "和花与和叶", so that no 和 stands next to another. */
export function zhNames(names: readonly string[]): string {
  const last = names.at(-1) ?? "";
  const before = names.at(-2);
  if (before === undefined) return last;
  return `${names.slice(0, -1).join("、")}${before.endsWith("和") || last.startsWith("和") ? "与" : "和"}${last}`;
}
export const enNames = (names: readonly string[]) => new Intl.ListFormat("en").format(names);

const zhDay = (day: string) => `${Number(day.slice(5, 7))} 月 ${Number(day.slice(8, 10))} 日`;
const utc = (day: string) => new Date(`${day.padEnd(10, "-01")}T00:00:00Z`);
const enDay = (day: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(utc(day));
const enMonth = (month: string) => new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(utc(month));

interface EventWords {
  title: string;
  line: string;
}

/** The words for something the site only knows the bare facts of. */
type EventTelling = (type: string, from: string | null, to: string | null) => EventWords | null;

const zhEvent: EventTelling = (type, from, to) => {
  switch (type) {
    case "birth": return { title: "出生了", line: to ? `在${to}出生。` : "" };
    case "arrival": return { title: to ? `到了${to}` : "到了新家", line: from ? `从${from}过来。` : "" };
    case "transfer": return { title: to ? `搬到${to}` : "搬家了", line: from ? `从${from}搬走。` : "" };
    case "return": return { title: "回国了", line: to ? `住进${to}。` : "" };
    case "first_debut": return { title: "第一次见客", line: to ? `在${to}和大家见面。` : "" };
    case "public_debut": return { title: "和大家见面了", line: to ? `在${to}。` : "" };
    case "naming": return { title: "有名字了", line: "" };
    case "death": return { title: "离开了", line: to ? `在${to}去世。` : "" };
    default: return null;
  }
};
const enEvent: EventTelling = (type, from, to) => {
  switch (type) {
    case "birth": return { title: "Born", line: to ? `Born at ${to}.` : "" };
    case "arrival": return { title: to ? `Arrived at ${to}` : "Arrived in a new home", line: from ? `Came from ${from}.` : "" };
    case "transfer": return { title: to ? `Moved to ${to}` : "Moved", line: from ? `Left ${from}.` : "" };
    case "return": return { title: "Back in China", line: to ? `Moved in at ${to}.` : "" };
    case "first_debut": return { title: "First day with visitors", line: to ? `Met visitors at ${to}.` : "" };
    case "public_debut": return { title: "On view", line: to ? `Met visitors at ${to}.` : "" };
    case "naming": return { title: "Given a name", line: "" };
    case "death": return { title: "Passed away", line: to ? `Passed away at ${to}.` : "" };
    default: return null;
  }
};

export const newsCopy = {
  zh: {
    title: "近况",
    lead: "谁回国了，谁搬家了，谁在隔离。按天记，每条都写着是从哪里看来的。",
    about: (names: readonly string[], title: string) => `${zhNames(names)}${title}`,
    event: zhEvent,
    day: zhDay,
    month: (month: string) => `${Number(month.slice(0, 4))} 年 ${Number(month.slice(5))} 月`,
    inPhoto: (name: string) => `照片里是${name}。`,
    credit: (by: string) => `照片来自 ${by}`,
    caption: (name: string, thatDay: boolean) => `${name}${thatDay ? "" : "，不是当天拍的"}。`,
    latest: "最近的三件事",
    waiting: "回来了，还不能见",
    waitingText: "刚搬过来的熊猫要先隔离检疫。粉色的圈是已经过去的天数。",
    tally: (label: string, day: number) => `${label}第 ${day} 天`,
    done: "天数满了，还没有新消息",
    open: (name: string) => `看${name}的资料`,
    atLeast: (days: number) => `至少 ${days} 天`,
    noLength: "没有说要多久",
    list: "这一年的事",
    show: "只看哪一种",
    all: "全部",
    mine: (name: string) => `${name}的`,
    kinds: { home: "回国", move: "搬家", debut: "见客" } satisfies Record<NewsKind, string>,
    none: "这里还没有它的消息。",
    birthdays: "下一个过生日的",
    turning: (years: number) => `满 ${years} 岁`,
    today: "就是今天",
    inDays: (days: number) => `还有 ${days} 天`,
    allBirthdays: "看全部生日",
    updated: (day: string) => `最后一条记在 ${zhDay(day)}。`,
    foot: "消息来自动物园和基地的公告，以及点名写到它们的新闻报道。没有列出来的，不代表没有发生。",
    source: (publisher: string) => `出处，${publisher}`,
    empty: "近况暂时没有内容，过一会儿再来看。",
  },
  en: {
    title: "News",
    lead: "Who came home, who moved, who is in quarantine. Kept day by day, each with where it was read.",
    about: (names: readonly string[], title: string) => `${enNames(names)}: ${title}`,
    event: enEvent,
    day: enDay,
    month: enMonth,
    inPhoto: (name: string) => `The photo shows ${name}. `,
    credit: (by: string) => `Photo: ${by}`,
    caption: (name: string, thatDay: boolean) => `${name}${thatDay ? "" : ", taken on another day"}. `,
    latest: "The latest three",
    waiting: "Arrived, but not on view yet",
    waitingText: "Pandas go into quarantine first after a long journey. The pink ring shows the days that have passed.",
    tally: (_label: string, day: number) => `Day ${day}`,
    done: "The days are over, no news yet",
    open: (name: string) => `More about ${name}`,
    atLeast: (days: number) => `at least ${days} days`,
    noLength: "nobody has said how long",
    list: "The past year",
    show: "Choose what to see",
    all: "All",
    mine: (name: string) => `About ${name}`,
    kinds: { home: "Back in China", move: "Moved", debut: "On view" } satisfies Record<NewsKind, string>,
    none: "Nothing about this panda yet.",
    birthdays: "Birthdays coming up",
    turning: (years: number) => `turns ${years}`,
    today: "Today",
    inDays: (days: number) => (days === 1 ? "tomorrow" : `in ${days} days`),
    allBirthdays: "See all birthdays",
    updated: (day: string) => `The last entry is from ${enDay(day)}.`,
    foot: "The news comes from zoos and panda bases, and from reports that name the pandas. What is not listed may still have happened.",
    source: (publisher: string) => `Source: ${publisher}`,
    empty: "There is no news to show right now. Please come back in a while.",
  },
} as const;

export type NewsCopy = (typeof newsCopy)[PublicLocale];
