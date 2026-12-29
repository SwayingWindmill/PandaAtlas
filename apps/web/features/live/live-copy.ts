import type { Span } from "@zhipanda/my-panda/live";

import type { PublicLocale } from "@/lib/locales";

const zhDay = (day: string) => `${Number(day.slice(0, 4))} 年 ${Number(day.slice(5, 7))} 月 ${Number(day.slice(8, 10))} 日`;
const enDay = (day: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export const liveCopy = {
  zh: {
    title: "熊猫直播",
    count: (time: string, on: number) => `现在 ${time}，${on} 路正在直播`,
    all: (count: number) => `${count} 路官方直播`,
    always: "全天都有",
    there: (time: string) => `当地 ${time}`,
    replay: "在放白天的录像",
    on: "正在直播",
    starts: (when: "tonight" | "today" | "tomorrow", time: string, about: boolean) => `${{ tonight: "今晚", today: "今天", tomorrow: "明天" }[when]} ${time} ${about ? "左右" : ""}开始`,
    list: "选一路直播",
    watch: (site: string) => `去${site}看`,
    inPhoto: (name: string, sure: boolean) => `照片里是${name}${sure ? "" : "，镜头里不一定是它"}。`,
    credit: (by: string) => `照片来自 ${by}`,
    chart: ["白天看国内，", "夜里看美国"] as readonly string[],
    chartText: "横着是北京时间的一天，粉色是真的在直播。美国三家关掉以后，会放白天的录像或者停播。",
    allDay: "全天",
    span: ([from, to]: Span, over: boolean, clock: (minute: number) => string, about: boolean) => `${about ? "大约 " : ""}${clock(from)} 到${over ? "第二天" : ""} ${clock(to)}`,
    now: (time: string) => `现在 ${time}`,
    profile: (name: string) => `看${name}的资料`,
    cameras: "成都基地有好几个镜头",
    camerasText: "熊猫会换住处，今天哪个镜头里是谁，熊猫频道没有写。",
    cameraCount: (count: number) => `${count} 个镜头`,
    foot: (day: string) => `直播都由各家自己播出，点开会去它们的网站。开播时间来自各家官网，${zhDay(day)}核对。圣地亚哥只写了“白天直播”，时间按当地日出日落推算。`,
  },
  en: {
    title: "Panda live cams",
    count: (time: string, on: number) => `It is ${time}. ${on === 1 ? "One camera is" : `${on} cameras are`} live`,
    all: (count: number) => `${count} official live cams`,
    always: "Live all day",
    there: (time: string) => `${time} there`,
    replay: "showing the day's recording",
    on: "Live now",
    starts: (when: "tonight" | "today" | "tomorrow", time: string, about: boolean) => `${{ tonight: "Tonight", today: "Today", tomorrow: "Tomorrow" }[when]} ${about ? "about " : ""}${time}`,
    list: "Choose a camera",
    watch: (site: string) => `Watch on ${site}`,
    inPhoto: (name: string, sure: boolean) => (sure ? `The photo shows ${name}. ` : `The photo shows ${name}, who may not be on camera. `),
    credit: (by: string) => `Photo: ${by}`,
    chart: ["Some panda is always on"] as readonly string[],
    chartText: "One day in your own time. Pink means truly live. At night the American zoos show a recording of the day, or nothing.",
    allDay: "All day",
    span: ([from, to]: Span, _over: boolean, clock: (minute: number) => string, about: boolean) => `${about ? "About " : ""}${clock(from)} to ${clock(to)}`,
    now: (time: string) => `Now ${time}`,
    profile: (name: string) => `More about ${name}`,
    cameras: "The Chengdu base has several cameras",
    camerasText: "Pandas change yards, and iPanda does not say who is on which camera today.",
    cameraCount: (count: number) => `${count} cameras`,
    foot: (day: string) => `The zoos run these cameras themselves, and each link opens their site. The hours come from their sites, checked on ${enDay(day)}. San Diego only says that it is live by day; its hours here follow sunrise and sunset.`,
  },
} as const;

export type LiveCopy = (typeof liveCopy)[PublicLocale];
