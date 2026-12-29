import { type Door, type VisitHours, clockTime, isClosedOn, seasonOn, weekdayOf } from "@zhipanda/my-panda/opening-hours";

const WEEKDAY = "一二三四五六日";
export const weekdayWord = (day: number) => `周${WEEKDAY[weekdayOf(day) - 1]}`;

/** Whether one can get in right now, in a few words. */
export function doorWords(door: Door): string {
  switch (door.now) {
    case "early": return `今天 ${clockTime(door.opens)} 开门`;
    case "open": return door.lastEntry ? `现在能进，最晚 ${clockTime(door.until)}` : `现在开着，${clockTime(door.until)} 关门`;
    case "late": return "今天已经停止入园";
    case "shut": return `关门了，明天 ${clockTime(door.opens)} 开门`;
    case "closed": return "今天关门了";
  }
}

/** What to know of a day before anything else. `time` is the clock over there, on the day that is today. */
export function dayWords(hours: VisitHours, day: number, time: string | null): string {
  const season = seasonOn(hours, day);
  if (isClosedOn(hours, day)) return "这天不开门";
  if (!season) return "这天的开放时间还没有公布";
  const last = season.lastEntry ?? season.close;
  if (time !== null && time >= last) return "今天进不去了，换一天";
  if (weekdayOf(day) === hours.restWeekday) return `${weekdayWord(day)}，有些活动场轮休`;
  if (time !== null && season.afternoonFrom && time >= season.afternoonFrom) return "上午场过了，下午场还能进";
  return `${clockTime(season.open)} 到 ${clockTime(last)} 可以进`;
}

/** The first sentence stands out when there is more after it. */
export function inSentences(text: string): { lead: string; rest: string | null } {
  const at = text.indexOf("。");
  return at < 1 || at > 40 || at === text.length - 1 ? { lead: text.replace(/。$/u, ""), rest: null } : { lead: text.slice(0, at), rest: text.slice(at + 1) };
}

/** "和花、欢黎黎，还有另外 28 只住在这里。" */
export function whoLives(names: readonly string[]): string {
  if (names.length === 0) return "现在没有熊猫住在这里。";
  return names.length > 2 ? `${names[0]}、${names[1]}，还有另外 ${names.length - 2} 只住在这里。` : `${names.join("、")}住在这里。`;
}
