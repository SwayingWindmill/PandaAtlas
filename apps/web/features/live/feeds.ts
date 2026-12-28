import { isDark, zoneOffset } from "@zhipanda/my-panda";

import type { PublicLocale } from "@/lib/locales";

type Text = Record<PublicLocale, string>;

/**
 * When a camera is live: all day, between two times where it is, or from sunrise to sunset.
 * The times were read on the pages of the zoos on 28 December 2026 (`CHECKED_ON`).
 */
type Airing = "always" | { from: string; to: string } | "daylight";

export interface Feed {
  key: string;
  /** The zoo or base, by its place slug. */
  place: string;
  name: Text;
  /** The big word on the page, and the name of its row in the chart. */
  word: Text;
  url: string;
  /** Whose page the link opens. */
  site: Text;
  timeZone: string;
  position: { latitude: number; longitude: number };
  airing: Airing;
  /** Shown in place of the camera while it is off. */
  replay: boolean;
  /** The panda whose photo stands for it. */
  face: string;
  /** Whether that panda is one of those in front of the camera. */
  sure: boolean;
}

export const CHECKED_ON = "2026-12-28";

export const FEEDS: readonly Feed[] = [
  {
    key: "chengdu", place: "chengdu-research-base",
    name: { zh: "成都基地", en: "Chengdu Panda Base" }, word: { zh: "成都基地", en: "Chengdu" },
    url: "https://live.ipanda.com/xmcd/index.shtml", site: { zh: "熊猫频道", en: "iPanda" },
    timeZone: "Asia/Shanghai", position: { latitude: 30.733, longitude: 104.1456 }, airing: "always", replay: false,
    face: "he-hua-chengdu", sure: false,
  },
  {
    key: "ccrcgp", place: "ccrcgp-wolong-shenshuping-base",
    name: { zh: "中国大熊猫保护研究中心", en: "China's panda conservation centre" }, word: { zh: "熊猫中心", en: "Sichuan" },
    url: "https://live.ipanda.com/xmwl/index.shtml", site: { zh: "熊猫频道", en: "iPanda" },
    timeZone: "Asia/Shanghai", position: { latitude: 30.985, longitude: 103.3182 }, airing: "always", replay: false,
    face: "fu-bao", sure: false,
  },
  {
    key: "washington", place: "smithsonian-national-zoo",
    name: { zh: "华盛顿国家动物园", en: "Smithsonian's National Zoo" }, word: { zh: "华盛顿", en: "Washington" },
    url: "https://nationalzoo.si.edu/webcams/panda-cam", site: { zh: "动物园官网", en: "the zoo's site" },
    timeZone: "America/New_York", position: { latitude: 38.9296, longitude: -77.0498 }, airing: { from: "07:00", to: "19:00" }, replay: true,
    face: "bao-li", sure: true,
  },
  {
    key: "san-diego", place: "san-diego-zoo",
    name: { zh: "圣地亚哥动物园", en: "San Diego Zoo" }, word: { zh: "圣地亚哥", en: "San Diego" },
    url: "https://zoo.sandiegozoo.org/cams/giant-panda-cam", site: { zh: "动物园官网", en: "the zoo's site" },
    timeZone: "America/Los_Angeles", position: { latitude: 32.7357, longitude: -117.1516 }, airing: "daylight", replay: true,
    face: "xin-bao", sure: true,
  },
  {
    key: "atlanta", place: "zoo-atlanta",
    name: { zh: "亚特兰大动物园", en: "Zoo Atlanta" }, word: { zh: "亚特兰大", en: "Atlanta" },
    url: "https://zooatlanta.org/panda-cam/", site: { zh: "动物园官网", en: "the zoo's site" },
    timeZone: "America/New_York", position: { latitude: 33.734, longitude: -84.372 }, airing: { from: "09:00", to: "16:00" }, replay: false,
    face: "fu-shuang-atlanta", sure: true,
  },
];

const MINUTE = 60_000;
export const DAY_MINUTES = 1440;
/** Sunrise is told to the quarter of an hour. */
const SUN_STEP = 15;

/** From one minute of the day to another, at most 0 to 1440. */
export type Span = readonly [from: number, to: number];

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const wrap = (minutes: number) => ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;

/** The minute of the day it is in a time zone. */
export function minuteIn(now: Date, timeZone: string): number {
  return wrap(Math.floor(now.getTime() / MINUTE) + zoneOffset(now, timeZone));
}

/** When a camera is live, in minutes of the day of another time zone. A span over midnight comes as two, the later one first. */
export function spansOf({ airing, timeZone, position }: Pick<Feed, "airing" | "timeZone" | "position">, now: Date, viewedFrom: string): Span[] {
  if (airing === "always") return [[0, DAY_MINUTES]];
  let from: number;
  let to: number;
  const shift = zoneOffset(now, viewedFrom) - zoneOffset(now, timeZone);
  if (airing === "daylight") {
    // Local midnight, so that the day found is one whole day over there.
    const midnight = now.getTime() - minuteIn(now, timeZone) * MINUTE;
    const light = Array.from({ length: DAY_MINUTES / SUN_STEP }, (_, step) => step * SUN_STEP).filter((minute) => !isDark(new Date(midnight + minute * MINUTE), position));
    [from, to] = [light[0] ?? 0, (light.at(-1) ?? 0) + SUN_STEP];
  } else {
    [from, to] = [minutesOf(airing.from), minutesOf(airing.to)];
  }
  from = wrap(from + shift);
  to = wrap(to + shift);
  if (from < to) return [[from, to]];
  return to === 0 ? [[from, DAY_MINUTES]] : [[from, DAY_MINUTES], [0, to]];
}

export const isOn = (spans: readonly Span[], minute: number) => spans.some(([from, to]) => from <= minute && minute < to);

/** "7:00"; the end of the day is 24:00. */
export const clock = (minute: number) => `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;

/** Two pandas in front of the same camera, and how to tell which is which. */
export interface Pair {
  place: Text;
  heading: Text;
  pandas: ReadonlyArray<{ slug: string; name: Text; told: Text }>;
  credit: Text;
}

export const PAIRS: readonly Pair[] = [
  {
    place: { zh: "圣地亚哥", en: "San Diego" },
    heading: { zh: "圆脸的是鑫宝，长鼻子的是云川", en: "Xin Bao has the round face, Yun Chuan the long nose" },
    pandas: [
      { slug: "xin-bao", name: { zh: "鑫宝", en: "Xin Bao" }, told: { zh: "脸又大又圆，耳朵也大。很好动，很会爬树。", en: "A large round face and big ears. Lively, and good at climbing trees." } },
      { slug: "yun-chuan", name: { zh: "云川", en: "Yun Chuan" }, told: { zh: "鼻子长一点，有点尖。它是白云和高高的外孙。", en: "A longer nose with a slight point. The grandson of Bai Yun and Gao Gao." } },
    ],
    credit: { zh: "San Diego Zoo Wildlife Alliance", en: "San Diego Zoo Wildlife Alliance" },
  },
  {
    place: { zh: "华盛顿", en: "Washington" },
    heading: { zh: "宝力和青宝，各住各的院子", en: "Bao Li and Qing Bao each have a yard" },
    pandas: [
      { slug: "bao-li", name: { zh: "宝力", en: "Bao Li" }, told: { zh: "男孩，2021 年 8 月出生。外婆是美香，外公是添添。", en: "Male, born in August 2021. Mei Xiang and Tian Tian are the grandparents." } },
      { slug: "qing-bao", name: { zh: "青宝", en: "Qing Bao" }, told: { zh: "女孩，2021 年 9 月出生。两只分开住，保育员会让它们换着用院子。", en: "Female, born in September 2021. The two live apart, and the keepers let them trade yards." } },
    ],
    credit: { zh: "Melina Kolburn、Mike Maguire，Wikimedia Commons", en: "Melina Kolburn and Mike Maguire, Wikimedia Commons" },
  },
];

/** The cameras of the Chengdu base that have a page of their own. */
export const CHENGDU_CAMERAS: ReadonlyArray<{ url: string; name: Text; count: number }> = [
  { url: "https://live.ipanda.com/xmcd/05/index.shtml", name: { zh: "云日馆", en: "Yunri pavilion" }, count: 4 },
  { url: "https://live.ipanda.com/xmcd/01/index.shtml", name: { zh: "成年园", en: "Adult yard" }, count: 2 },
  { url: "https://live.ipanda.com/xmcd/09/index.shtml", name: { zh: "一号别墅", en: "Villa 1" }, count: 2 },
  { url: "https://live.ipanda.com/xmcd/07/index.shtml", name: { zh: "母子园", en: "Mothers and cubs" }, count: 2 },
];
