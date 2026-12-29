import { describe, expect, it } from "vitest";

import { feedOf, hoursWords, inOrder, nextStart, showingOf, startWords, stateWords } from "./showings";

const washington = feedOf("smithsonian-national-zoo")!;
const sanDiego = feedOf("san-diego-zoo")!;
const chengdu = feedOf("chengdu-research-base")!;
/** 12:30 in China, 23:30 of the day before in Washington. */
const NOON = new Date("2026-12-29T04:30:00Z");

describe("the cameras", () => {
  it("are found by who runs them", () => {
    expect(feedOf("ccrcgp")?.key).toBe("ccrcgp");
    expect(feedOf("everland")).toBeUndefined();
  });

  it("start with what is live, then with what is next, after the one asked for", () => {
    const keys = inOrder(NOON).map(({ key }) => key);
    expect(keys.slice(0, 2)).toEqual(["chengdu", "ccrcgp"]);
    expect(keys.slice(2)).toEqual(["washington", "atlanta", "san-diego"]);
    expect(inOrder(NOON, "san-diego").map(({ key }) => key)).toEqual(["san-diego", "chengdu", "ccrcgp", "washington", "atlanta"]);
  });

  it("start again the same evening or the next day", () => {
    expect(nextStart(washington, NOON).toISOString()).toBe("2026-12-29T12:00:00.000Z");
    expect(startWords(washington, NOON)).toBe("今晚 20:00");
    // 9:10 in China: Washington has gone off at 8:00.
    expect(startWords(washington, new Date("2026-12-29T01:10:00Z"))).toBe("今晚 20:00");
    // 1:00 in China, 9:00 in San Diego, the sun is up; at 10:00 in China it has set.
    expect(showingOf(sanDiego, new Date("2026-12-28T17:00:00Z")).on).toBe(true);
    expect(startWords(sanDiego, new Date("2026-12-29T02:00:00Z"))).toMatch(/^今晚 2[23]:\d\d 左右$/);
    // 22:00 in Atlanta on a summer day is 10:00 in China, and it opens at 21:00 there.
    expect(startWords(feedOf("zoo-atlanta")!, new Date("2026-07-01T02:00:00Z"))).toBe("今晚 21:00");
    expect(startWords({ ...chengdu, airing: { from: "08:00", to: "11:00" } }, NOON)).toBe("明天 8:00");
  });

  it("keep to the clocks over there on the night these are changed", () => {
    // Washington goes to summer time at 2:00 on 14 March 2027: its 7:00 is 11:00 UTC from then on.
    expect(nextStart(washington, new Date("2027-03-14T03:00:00Z")).toISOString()).toBe("2027-03-14T11:00:00.000Z");
    expect(nextStart(washington, new Date("2026-11-01T03:00:00Z")).toISOString()).toBe("2026-11-01T12:00:00.000Z");
  });

  it("say what is on and for how long", () => {
    expect(stateWords(showingOf(chengdu, NOON), "12:30")).toBe("全天都有");
    expect(stateWords(showingOf(washington, NOON), "23:30")).toBe("当地现在 23:30，在放白天的录像");
    expect(stateWords(showingOf(feedOf("zoo-atlanta")!, NOON), "23:30")).toBe("当地现在 23:30，已经停播");
    expect(stateWords(showingOf(washington, new Date("2026-12-28T15:00:00Z")), "10:00")).toBe("播到 8:00，当地现在 10:00");
    expect(hoursWords(showingOf(washington, NOON))).toBe("20:00 到第二天 8:00");
    expect(hoursWords(showingOf(chengdu, NOON))).toBe("全天");
    expect(hoursWords(showingOf(sanDiego, NOON))).toMatch(/^大约 2[23]:\d\d 到第二天 \d:\d\d$/);
  });
});
