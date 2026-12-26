import { likelyActivity } from "@zhipanda/my-panda";

/** What fans call a home whose full name fills two lines. */
const SHORT: Readonly<Record<string, string>> = {
  "成都大熊猫繁育研究基地": "成都基地",
  "中国大熊猫保护研究中心雅安碧峰峡基地": "雅安碧峰峡基地",
  "中国大熊猫保护研究中心卧龙神树坪基地": "卧龙神树坪基地",
  "中国大熊猫保护研究中心都江堰基地（中华大熊猫苑）": "都江堰基地",
  "中国大熊猫保护研究中心绵阳基地（绵阳中华大熊猫苑）": "绵阳基地",
  "成都大熊猫繁育研究基地都江堰野放繁育研究中心（熊猫谷）": "都江堰熊猫谷",
  "爱宝乐园熊猫世界": "爱宝乐园",
  "海峡（福州）大熊猫研究交流中心（福州熊猫世界）": "福州熊猫世界",
  "乌鲁木齐水上乐园大熊猫馆": "乌鲁木齐水上乐园",
};

export function shortPlace(name: string): string {
  return SHORT[name] ?? name;
}

export const DOING = { eating: "大概在吃竹子", resting: "大概在歇着", playing: "大概在玩" } as const;

const clocks = new Map<string, Intl.DateTimeFormat>();

/** "21:40，大概在歇着". */
export function clockLine(ms: number, timeZone: string): string {
  let clock = clocks.get(timeZone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    clocks.set(timeZone, clock);
  }
  const time = clock.format(ms);
  return `${time}，${DOING[likelyActivity(time)]}`;
}
