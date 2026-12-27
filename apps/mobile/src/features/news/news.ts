import type { components } from "@zhipanda/api-client";

import type { Shown } from "@/features/portraits/shot";

type Item = components["schemas"]["PandaNewsItemDto"];

/** What happened to a panda, or to a few together. The first of them stands for all. */
export interface News extends Omit<Item, "pandaSlugs"> {
  pandas: [Shown, ...Shown[]];
}

/** How long something is shown as going on, or its days are counted, when nobody said how long it takes. */
const A_WHILE = 30;
/** News older than this is not brought to the home page. */
const RECENT = 45;

const daysFrom = (day: string, today: string) => Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);

/** Leaves out the pandas the app has no page for, and the news with none left. */
export function toNews(items: readonly Item[], known: readonly Shown[]): News[] {
  const bySlug = new Map(known.map((panda) => [panda.slug, panda]));
  return items.flatMap(({ pandaSlugs, ...item }) => {
    const [first, ...others] = pandaSlugs.flatMap((slug) => bySlug.get(slug) ?? []);
    return first ? [{ ...item, pandas: [first, ...others] }] : [];
  });
}

/** Which day of it today is, while that is worth counting. */
export function tallyOf({ count }: Pick<News, "count">, today: string): { day: number; days: number | null; said: string } | null {
  if (!count) return null;
  const day = daysFrom(count.since, today) + 1;
  return day >= 1 && day <= (count.days ?? A_WHILE) ? { day, days: count.days, said: `${count.label}第 ${day} 天` } : null;
}

/** It goes on, as far as anybody said. After that only its day is told: nobody has said that it is over. */
export function isHappening({ ongoing, count, happenedOn }: Pick<News, "ongoing" | "count" | "happenedOn">, today: string): boolean {
  return ongoing && daysFrom(count?.since ?? happenedOn, today) < (count?.days ?? A_WHILE);
}

export const isRecent = (news: Pick<News, "ongoing" | "count" | "happenedOn">, today: string) => isHappening(news, today) || daysFrom(news.happenedOn, today) <= RECENT;

export const isAbout = ({ pandas }: Pick<News, "pandas">, slug: string) => pandas.some((panda) => panda.slug === slug);

/** "睿宝和辉宝"; "和花与和叶", so that no 和 stands next to another. */
export function namesOf({ pandas }: Pick<News, "pandas">): string {
  const names = pandas.map(({ name }) => name);
  const last = names.pop()!;
  const before = names.at(-1);
  if (before === undefined) return last;
  return `${names.join("、")}${before.endsWith("和") || last.startsWith("和") ? "与" : "和"}${last}`;
}

/** Breaks a line after its comma where that gives two short ones of at most so many letters. */
export function inTwo(line: string, most: number): string {
  const [first, second, ...more] = line.split("，");
  return first && second && more.length === 0 && first.length < most && second.length <= most ? `${first}，\n${second}` : line;
}

/** "12月15日", with its year once that is not plain any more. */
export function dayTold(day: string, today: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${daysFrom(day, today) < 300 ? "" : `${year}年`}${month}月${date}日`;
}
