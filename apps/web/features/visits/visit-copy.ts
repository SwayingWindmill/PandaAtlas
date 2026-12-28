import type { PublicLocale } from "@/lib/locales";

import type { Door } from "./opening-hours";

const zhList = (names: readonly string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join("、")}和${names.at(-1)}`);
const enList = (names: readonly string[]) => new Intl.ListFormat("en").format(names);
const zhDay = (day: string) => `${Number(day.slice(0, 4))} 年 ${Number(day.slice(5, 7))} 月 ${Number(day.slice(8, 10))} 日`;
const enDay = (day: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const enMonth = (month: number) => new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, month - 1, 1)));

type MonthDay = readonly [month: number, day: number];
const monthDay = (text: string): MonthDay => [Number(text.slice(0, 2)), Number(text.slice(3))];
const isFirst = ([, day]: MonthDay) => day === 1;
const isLast = ([month, day]: MonthDay) => day >= new Date(Date.UTC(2024, month, 0)).getUTCDate();

const doorZh = (door: Door, time: (text: string) => string): string => {
  switch (door.now) {
    case "early": return `今天 ${time(door.opens)} 开门`;
    case "open": return door.lastEntry ? `现在开着，${time(door.until)} 停止入园` : `现在开着，${time(door.until)} 关门`;
    case "late": return "今天已经停止入园";
    case "shut": return `今天关门了，明天 ${time(door.opens)} 开门`;
    case "closed": return "今天关门了";
  }
};
const doorEn = (door: Door, time: (text: string) => string): string => {
  switch (door.now) {
    case "early": return `Opens at ${time(door.opens)} today`;
    case "open": return door.lastEntry ? `Open now, last entry ${time(door.until)}` : `Open now, until ${time(door.until)}`;
    case "late": return "No more entry today";
    case "shut": return `Closed now, opens at ${time(door.opens)} tomorrow`;
    case "closed": return "Closed for today";
  }
};

export const visitCopy = {
  zh: {
    door: doorZh,
    invite: (name: string) => `去${name}看熊猫`,
    here: (names: readonly string[], count: number) => (count > names.length ? `${names.join("、")}，还有另外 ${count - names.length} 只住在这里。` : `${zhList(names)}住在这里。`),
    nobody: "现在没有熊猫住在这里。",
    bases: (name: string, count: number) => `${name}有 ${count} 个能看到熊猫的地方，选一个看看怎么去。`,
    inPhoto: (name: string) => `照片里是${name}。`,
    credit: (by: string) => `照片来自 ${by}`,
    want: "想去",
    wanted: "已经记下了",
    way: "怎么去",
    cam: "看官方直播",
    when: "什么时候去",
    whenLede: "时间是园区公布的，当地时间。",
    season: (from: string, to: string) => {
      const [start, end] = [monthDay(from), monthDay(to)];
      const last = isLast(end) ? `${end[0]} 月` : `${end[0]} 月 ${end[1]} 日`;
      const first = isFirst(start) ? `${start[0]} 月` : `${start[0]} 月 ${start[1]} 日`;
      return first === last ? first : `${first}到 ${last}`;
    },
    morning: "上午票",
    afternoon: "下午票",
    enter: "可以入园",
    span: (from: string, to: string) => `${from} 到 ${to} 入园`,
    opens: "开门",
    change: "换下午票",
    last: "停止入园",
    closes: "关门",
    now: "现在",
    restToday: (day: number) => `今天是周${"一二三四五六日"[day - 1]}，有些活动场轮休`,
    restTomorrow: (day: number) => `明天是周${"一二三四五六日"[day - 1]}，有些活动场轮休`,
    who: (count: number) => `${count} 只住在这里`,
    whoLede: "当天在哪个馆、出不出来，要看园区安排。点一只，看看它是谁。",
    age: (years: number) => (years ? `${years} 岁` : "不到 1 岁"),
    noAge: "年龄没查到",
    unsure: "近况待确认",
    sex: { female: "女孩", male: "男孩", unknown: null },
    born: (day: string) => (day.length === 10 ? `${zhDay(day)}出生` : `${day.slice(0, 4)} 年出生`),
    twin: (names: readonly string[]) => `和${zhList(names)}是${names.length === 1 ? "双胞胎" : "一胎的"}`,
    parents: (mother: string | null, father: string | null) => [mother && `妈妈是${mother}`, father && `爸爸是${father}`].filter(Boolean).join("，"),
    join: (parts: readonly string[]) => parts.join("，"),
    open: "看资料",
    toHere: "怎么去",
    routeTo: (gate: string) => `到${gate}`,
    taxi: "打车从哪里出发",
    fare: (yuan: number) => `约 ${yuan} 元`,
    minutes: ([least, most]: readonly number[]) => `${least} 到 ${most} 分钟`,
    map: "在地图里打开",
    site: "官网",
    been: "去过了吗",
    beenText: "记下日期，以后在“我的熊猫”里还能看到。要先登录。",
    beenDone: (name: string) => `今天去过${name}`,
    beenDoneText: (day: string) => `${zhDay(day)}，记好了。在“我的熊猫”里能看到。`,
    beenButton: "今天去过了",
    beenUndo: "记错了，撤销",
    beenFailed: "现在记不了，过一会儿再试。",
    former: (count: number) => `${count} 只以前住在这里`,
    more: "还能去哪里看",
    count: (count: number) => `${count} 只`,
    away: (count: string, kilometres: number | null) => (kilometres === null ? count : `${count}，离这里 ${kilometres.toLocaleString("zh-CN")} 公里`),
    area: (place: string) => `熊猫在${place}`,
    about: (names: readonly string[], title: string) => `${zhList(names)}${title}`,
    on: (day: string) => `${zhDay(day)}。`,
    allNews: "看近况",
    checked: (day: string) => `参观信息 ${zhDay(day)}核对，出发前再看一眼官网。住在这里的熊猫是最后一次核实的记录，不是实时位置。`,
    sources: "出处",
  },
  en: {
    door: doorEn,
    invite: (name: string) => `See the pandas at ${name}`,
    here: (names: readonly string[], count: number) => (count > names.length ? `${names.join(", ")} and ${count - names.length} more live here.` : `${enList(names)} ${names.length === 1 ? "lives" : "live"} here.`),
    nobody: "No giant pandas live here right now.",
    bases: (name: string, count: number) => `${name} has ${count} places to see pandas. Pick one to see how to get there.`,
    inPhoto: (name: string) => `The photo shows ${name}. `,
    credit: (by: string) => `Photo: ${by}`,
    want: "Want to go",
    wanted: "On your list",
    way: "Getting there",
    cam: "Watch the official live cam",
    when: "When to go",
    whenLede: "The published hours, in local time.",
    season: (from: string, to: string) => {
      const [start, end] = [monthDay(from), monthDay(to)];
      const first = isFirst(start) ? enMonth(start[0]) : `${start[1]} ${enMonth(start[0])}`;
      const last = isLast(end) ? enMonth(end[0]) : `${end[1]} ${enMonth(end[0])}`;
      return first === last ? first : `${first} to ${last}`;
    },
    morning: "Morning ticket",
    afternoon: "Afternoon ticket",
    enter: "Doors open",
    span: (from: string, to: string) => `Get in from ${from} to ${to}`,
    opens: "opens",
    change: "afternoon tickets",
    last: "last entry",
    closes: "closes",
    now: "Now",
    restToday: () => "Some panda yards rest today",
    restTomorrow: () => "Some panda yards rest tomorrow",
    who: (count: number) => (count === 1 ? "One panda lives here" : `${count} pandas live here`),
    whoLede: "Who is out, and in which yard, is up to the keepers on the day. Pick a face to see who it is.",
    age: (years: number) => (years ? `${years} ${years === 1 ? "year" : "years"} old` : "Under a year old"),
    noAge: "Age unknown",
    unsure: "Not confirmed lately",
    sex: { female: "Female", male: "Male", unknown: null },
    born: (day: string) => (day.length === 10 ? `born ${enDay(day)}` : `born in ${day.slice(0, 4)}`),
    twin: (names: readonly string[]) => (names.length === 1 ? `twin of ${names[0]}` : `born with ${enList(names)}`),
    parents: (mother: string | null, father: string | null) => (mother && father ? `cub of ${mother} and ${father}` : mother || father ? `cub of ${mother ?? father}` : ""),
    join: (parts: readonly string[]) => parts.join(", ").replace(/^./u, (letter) => letter.toUpperCase()),
    open: "Profile",
    toHere: "Getting there",
    routeTo: (gate: string) => `To the ${gate}`,
    taxi: "By taxi from",
    fare: (yuan: number) => `About ¥${yuan}`,
    minutes: ([least, most]: readonly number[]) => `${least} to ${most} minutes`,
    map: "Open in a map",
    site: "Official site",
    been: "Been here?",
    beenText: "Write down the day, and it stays in My Pandas. You need to sign in first.",
    beenDone: (name: string) => `You were at ${name} today`,
    beenDoneText: (day: string) => `${enDay(day)}, written down. You can find it in My Pandas.`,
    beenButton: "I was here today",
    beenUndo: "Undo",
    beenFailed: "This cannot be saved right now. Try again in a while.",
    former: (count: number) => (count === 1 ? "One panda used to live here" : `${count} pandas used to live here`),
    more: "Where else to see pandas",
    count: (count: number) => `${count} ${count === 1 ? "panda" : "pandas"}`,
    away: (count: string, kilometres: number | null) => (kilometres === null ? count : `${count}, ${kilometres.toLocaleString("en")} km from here`),
    area: (place: string) => `The pandas are at ${place}`,
    about: (names: readonly string[], title: string) => `${enList(names)}: ${title}`,
    on: (day: string) => `${enDay(day)}. `,
    allNews: "More news",
    checked: (day: string) => `Visitor information checked on ${enDay(day)}. Look at the official site before you leave. Where pandas live is the last verified record, not a live position.`,
    sources: "Sources",
  },
} as const;

export type VisitCopy = (typeof visitCopy)[PublicLocale];
