import { likelyActivity, localTime } from "@zhipanda/my-panda";

/** What fans call a home whose full name fills two lines. */
const SHORT: Readonly<Record<string, string>> = {
  "成都大熊猫繁育研究基地": "成都基地",
  "中国大熊猫保护研究中心雅安碧峰峡基地": "碧峰峡基地",
  "中国大熊猫保护研究中心卧龙神树坪基地": "神树坪基地",
  "中国大熊猫保护研究中心都江堰基地（中华大熊猫苑）": "都江堰基地",
  "中国大熊猫保护研究中心绵阳基地（绵阳中华大熊猫苑）": "绵阳基地",
  "成都大熊猫繁育研究基地都江堰野放繁育研究中心（熊猫谷）": "熊猫谷",
  "爱宝乐园熊猫世界": "爱宝乐园",
  "海峡（福州）大熊猫研究交流中心（福州熊猫世界）": "福州熊猫世界",
  "乌鲁木齐水上乐园大熊猫馆": "乌鲁木齐水上乐园",
};

export function shortPlace(name: string): string {
  return SHORT[name] ?? name;
}

export const DOING = { eating: "大概在吃竹子", resting: "大概在歇着", playing: "大概在玩" } as const;

/** "21:40，大概在歇着". */
export function clockLine(ms: number, timeZone: string): string {
  const time = localTime(new Date(ms), timeZone);
  return `${time}，${DOING[likelyActivity(time)]}`;
}

/** The countries a panda of the records lives in or has left. Hermes has no names of its own for them. */
export const COUNTRY: Readonly<Record<string, string>> = {
  AT: "奥地利", AU: "澳大利亚", BE: "比利时", CA: "加拿大", CN: "中国", DE: "德国", DK: "丹麦", ES: "西班牙", FI: "芬兰", FR: "法国", GB: "英国",
  ID: "印度尼西亚", JP: "日本", KR: "韩国", MX: "墨西哥", MY: "马来西亚", NL: "荷兰", QA: "卡塔尔", RU: "俄罗斯", SG: "新加坡", TH: "泰国", US: "美国",
};
