import { DAY_MINUTES, FEEDS, type Feed, type Span, clock, isOn, minuteIn, spansOf } from "@zhipanda/my-panda/live";

const MINUTE = 60_000;
const EVENING = 18 * 60;
/** All times are told as they are in China. */
export const BEIJING = "Asia/Shanghai";

export interface Showing {
  feed: Feed;
  /** When it is live, in minutes of the day in China. */
  spans: readonly Span[];
  on: boolean;
}

/** The camera of a zoo or a base, by the slug of who runs it. */
export const feedOf = (venue: string): Feed | undefined => FEEDS.find(({ key, place }) => key === venue || place === venue);

export function showingOf(feed: Feed, now: Date): Showing {
  const spans = spansOf(feed, now, BEIJING);
  return { feed, spans, on: isOn(spans, minuteIn(now, BEIJING)) };
}

/** When a camera that is off goes live again. */
export function nextStart(feed: Feed, now: Date): Date {
  const minute = Math.floor(now.getTime() / MINUTE) * MINUTE;
  const until = (as: Date) => (spansOf(feed, as, BEIJING)[0]![0] - minuteIn(now, BEIJING) + DAY_MINUTES) % DAY_MINUTES;
  const first = new Date(minute + until(now) * MINUTE);
  // The clocks over there may have been changed by then.
  return new Date(minute + until(first) * MINUTE);
}

/** What is live now comes first, then what is next. The camera that was asked for comes before all of them. */
export function inOrder(now: Date, asked?: string): Feed[] {
  const wait = (feed: Feed) => (feed.key === asked ? -2 : showingOf(feed, now).on ? -1 : nextStart(feed, now).getTime());
  return [...FEEDS].sort((a, b) => wait(a) - wait(b));
}

const about = ({ airing }: Feed) => airing === "daylight";

/** "今晚 20:00", "明天 6:45 左右". */
export function startWords(feed: Feed, now: Date): string {
  const at = nextStart(feed, now);
  const minute = minuteIn(at, BEIJING);
  const day = minute < minuteIn(now, BEIJING) ? "明天" : minute >= EVENING ? "今晚" : "今天";
  return `${day} ${clock(minute)}${about(feed) ? " 左右" : ""}`;
}

const endOf = (spans: readonly Span[]) => spans.at(-1)![1];

/** "全天都有", "播到 8:00，当地 7:31", "当地 0:31，在放白天的录像". */
export function stateWords({ feed, spans, on }: Showing, there: string): string {
  if (feed.airing === "always") return "全天都有";
  if (on) return `播到 ${clock(endOf(spans))}${about(feed) ? " 左右" : ""}，当地现在 ${there}`;
  return `当地现在 ${there}，${feed.replay ? "在放白天的录像" : "已经停播"}`;
}

/** "全天", "20:00 到第二天 8:00". */
export function hoursWords({ feed, spans }: Showing): string {
  if (feed.airing === "always") return "全天";
  return `${about(feed) ? "大约 " : ""}${clock(spans[0]![0])} 到${spans.length > 1 ? "第二天" : ""} ${clock(endOf(spans))}`;
}
