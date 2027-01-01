import type { PandaActivity } from "@zhipanda/my-panda";

const zhList = (names: readonly string[]) => (names.length < 3 ? names.join("和") : `${names.slice(0, -1).join("、")}和${names.at(-1)}`);
const enList = (names: readonly string[]) => new Intl.ListFormat("en").format(names);
const zhDay = (day: string) => `${Number(day.slice(5, 7))}月${Number(day.slice(8, 10))}日`;
const enDay = (day: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const enHours = (hours: number) => `${hours} ${hours === 1 ? "hour" : "hours"}`;
const enPandas = (count: number) => `${count} ${count === 1 ? "panda" : "pandas"}`;

const zhDoing: Record<PandaActivity, string> = { eating: "大概在吃竹子", resting: "大概在睡觉", playing: "大概在玩" };
const enDoing: Record<PandaActivity, string> = { eating: "probably eating bamboo", resting: "probably asleep", playing: "probably playing" };

export const mapCopy = {
  zh: {
    title: "熊猫在哪里",
    views: { world: "全世界", china: "国内", moves: "谁搬家了" },
    viewsLabel: "看哪张地图",
    stage: "熊猫住处地图，可以左右移动",
    summary: (places: number, pandas: number) => `${places} 个地方住着 ${pandas} 只。`,
    dark: (places: number, eating: number, later: boolean) =>
      `${later ? "那时" : "现在"}有 ${places} 个地方天黑了，${eating} 只大概在吃竹子。`,
    moved: (day: string, names: readonly string[], from: string | null, to: string) =>
      `${zhDay(day)}，${zhList(names)}${from ? `从${from}搬到了${to}` : `到了${to}`}。`,
    chinaMark: (places: number) => `国内 ${places} 个地方`,
    openChina: (places: number, pandas: number) => `看国内 ${places} 个地方，${pandas} 只熊猫`,
    homeMark: (name: string, count: number) => `${name}，${count} 只熊猫`,
    moveMark: (names: readonly string[]) => zhList(names),
    clock: "北京时间，现在",
    clockLater: (hours: number) => `北京时间，${hours} 小时后`,
    slider: "往后看几个小时",
    sliderValue: (time: string, hours: number) => (hours ? `${hours} 小时后，北京时间 ${time}` : `现在，北京时间 ${time}`),
    backToNow: "回到现在",
    close: "关闭",
    inPhoto: (name: string) => `照片里是${name}。`,
    credit: (name: string) => `照片来自 ${name}`,
    here: (time: string, later: boolean) => `${later ? "那时" : "现在"} ${time}，`,
    doing: zhDoing,
    others: "还有",
    visit: "怎么去",
    residents: (count: number) => `这里的 ${count} 只`,
    nearest: (from: string | null, place: string) => `离${from ?? "你"}最近的熊猫，在${place}`,
    nearestText: "按直线距离算。开门时间和门票以动物园的公告为准。",
    locate: "用我的位置",
    noLocation: "没有拿到你的位置。点一座城市也可以。",
    kilometres: (count: number) => `${count.toLocaleString("zh-CN")} 公里`,
    live: (names: readonly string[], count: number) => `${names.join("、")}${count > names.length ? `等 ${count} 只` : ""}住在这里`,
    movedCount: (count: number, thisYear: boolean) => `${thisYear ? "今年" : "过去一年"}，${count} 只熊猫搬了家`,
    movedText: "到家的日子和去了哪里，来自动物园和基地的公告，以及新闻报道。先后住过两个地方，不代表运输走的就是这条线。",
    day: zhDay,
    names: zhList,
    to: "到",
    all: (count: number) => `按名字看全部 ${count} 个地方`,
    foot: "住处是最后一次核实的记录，不是实时位置。有几只是否在世还待确认，资料页里有标明。亮的地方是白天。在做什么是按野外大熊猫的作息推算的，作息来自 WWF 中国。地形来自 Natural Earth，夜里的灯火来自 NASA。",
  },
  en: {
    title: "Where pandas live",
    views: { world: "World", china: "Around China", moves: "Who moved" },
    viewsLabel: "Choose a map",
    stage: "Map of panda homes, scrolls sideways",
    summary: (places: number, pandas: number) => `${enPandas(pandas)} live in ${places} ${places === 1 ? "place" : "places"}.`,
    dark: (places: number, eating: number, later: boolean) =>
      `${later ? "By then it is" : "It is"} dark in ${places} of them, and ${enPandas(eating)} ${eating === 1 ? "is" : "are"} probably eating bamboo.`,
    moved: (day: string, names: readonly string[], from: string | null, to: string) =>
      `On ${enDay(day)}, ${enList(names)} ${from ? `moved from ${from} to ${to}` : `arrived at ${to}`}.`,
    chinaMark: (places: number) => `${places} ${places === 1 ? "place" : "places"} around China`,
    openChina: (places: number, pandas: number) => `See ${places} ${places === 1 ? "place" : "places"} around China, ${enPandas(pandas)}`,
    homeMark: (name: string, count: number) => `${name}, ${enPandas(count)}`,
    moveMark: (names: readonly string[]) => enList(names),
    clock: "in Beijing, now",
    clockLater: (hours: number) => `in Beijing, ${enHours(hours)} from now`,
    slider: "Look some hours ahead",
    sliderValue: (time: string, hours: number) => (hours ? `${enHours(hours)} from now, ${time} in Beijing` : `Now, ${time} in Beijing`),
    backToNow: "Back to now",
    close: "Close",
    inPhoto: (name: string) => `The photo shows ${name}. `,
    credit: (name: string) => `Photo: ${name}`,
    here: (time: string, later: boolean) => `${later ? "Then" : "Now"} ${time}, `,
    doing: enDoing,
    others: "more",
    visit: "Plan a visit",
    residents: (count: number) => (count === 1 ? "The panda here" : `All ${count} here`),
    nearest: (from: string | null, place: string) => `The pandas nearest to ${from ?? "you"} are at ${place}`,
    nearestText: "Measured in a straight line. Check opening hours and tickets with the zoo.",
    locate: "Use my location",
    noLocation: "Your location is not available. You can pick a city instead.",
    kilometres: (count: number) => `${count.toLocaleString("en")} km`,
    live: (names: readonly string[], count: number) =>
      `Home of ${count > names.length ? `${names.join(", ")} and ${count - names.length} more` : enList(names)}`,
    movedCount: (count: number, thisYear: boolean) => `${enPandas(count)} moved ${thisYear ? "this year" : "in the past year"}`,
    movedText: "Dates and places come from zoo and base announcements and from news reports. Two homes in a row do not say which way the pandas travelled.",
    day: enDay,
    names: enList,
    to: "to",
    all: (count: number) => `All ${count} places by name`,
    foot: "Homes are the last verified record, not a live location. Whether a few of these pandas are alive is still to be confirmed; their profiles say so. Bright areas are in daylight. What pandas are doing is estimated from the daily rhythm of wild pandas, as described by WWF China. Relief by Natural Earth, night lights by NASA.",
  },
} as const;

export type MapCopy = (typeof mapCopy)[keyof typeof mapCopy];
