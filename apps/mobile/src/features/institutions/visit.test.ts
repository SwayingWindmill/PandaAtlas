import { describe, expect, it } from "vitest";

import { dayWords, doorWords, inSentences, whoLives } from "./visit";

const day = (text: string) => Date.parse(`${text}T00:00:00Z`);
const hours = {
  seasons: [{ from: "11-01", to: "02-29", open: "08:00", lastEntry: "16:30", close: "17:30", afternoonFrom: "12:00" }],
  closedOn: ["12-31"],
  restWeekday: 1,
};

describe("a visit", () => {
  it("says what a day is like", () => {
    expect(dayWords(hours, day("2026-12-29"), "09:00")).toBe("8:00 到 16:30 可以进");
    expect(dayWords(hours, day("2026-12-29"), "12:00")).toBe("上午场过了，下午场还能进");
    expect(dayWords(hours, day("2026-12-29"), "16:30")).toBe("今天进不去了，换一天");
    expect(dayWords(hours, day("2026-12-30"), null)).toBe("8:00 到 16:30 可以进");
    expect(dayWords(hours, day("2026-12-31"), null)).toBe("这天不开门");
    expect(dayWords(hours, day("2027-01-04"), null)).toBe("周一，有些活动场轮休");
    expect(dayWords(hours, day("2027-03-01"), null)).toBe("这天的开放时间还没有公布");
  });

  it("says whether the doors are open", () => {
    expect(doorWords({ now: "early", opens: "08:00" })).toBe("今天 8:00 开门");
    expect(doorWords({ now: "open", until: "16:30", lastEntry: true })).toBe("现在能进，最晚 16:30");
    expect(doorWords({ now: "shut", opens: "08:00" })).toBe("关门了，明天 8:00 开门");
  });

  it("lets the first sentence of a tip stand out", () => {
    expect(inSentences("每个人都要预约。最早提前 14 天。")).toEqual({ lead: "每个人都要预约", rest: "最早提前 14 天。" });
    expect(inSentences("拍照别开闪光灯。")).toEqual({ lead: "拍照别开闪光灯", rest: null });
  });

  it("names two of those who live there", () => {
    expect(whoLives([])).toBe("现在没有熊猫住在这里。");
    expect(whoLives(["鑫宝", "云川"])).toBe("鑫宝、云川住在这里。");
    expect(whoLives(["和花", "欢黎黎", "润玥"])).toBe("和花、欢黎黎，还有另外 1 只住在这里。");
  });
});
