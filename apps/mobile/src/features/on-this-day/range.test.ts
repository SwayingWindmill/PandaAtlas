import { describe, expect, it } from "vitest";

import { comingDays, sentenceOn } from "./range";

describe("comingDays", () => {
  it("starts today and goes on over the end of a year", () => {
    const days = comingDays("2026-12-26");
    expect([days[0], days[6], days.length]).toEqual(["2026-12-26", "2027-01-01", 31]);
  });
});

describe("sentenceOn", () => {
  it("says 今天 only today", () => {
    const memory = { text: "3 年前的今天回国，住进雅安碧峰峡基地" };
    expect(sentenceOn(memory, "2026-11-04", "2026-11-04")).toBe(memory.text);
    expect(sentenceOn(memory, "2026-11-08", "2026-11-04")).toBe("3 年前的这天回国，住进雅安碧峰峡基地");
    expect(sentenceOn({ text: "今天满月" }, "2026-11-08", "2026-11-04")).toBe("这天满月");
    expect(sentenceOn({ text: "6 岁生日" }, "2026-11-08", "2026-11-04")).toBe("6 岁生日");
  });
});
