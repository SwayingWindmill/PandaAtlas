import { describe, expect, it } from "vitest";

import {
  MILESTONE_CONFIG,
  addDays,
  addMonths,
  cubDayOn,
  milestoneNumbers,
  personalMilestones,
  visitNumbers,
  visitTitle,
} from "./milestones";

describe("addMonths and addDays", () => {
  it("lands on the month's last day when the month is shorter", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2024-02-29", 12)).toBe("2025-02-28");
    expect(addMonths("2025-12-15", 1)).toBe("2026-01-15");
  });

  it("counts days across months and years", () => {
    expect(addDays("2026-06-03", 100)).toBe("2026-09-11");
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
  });
});

describe("cubDayOn", () => {
  it("is 满月 a month after the birth and 满百天 100 days after", () => {
    expect(cubDayOn("2026-06-03", "2026-07-03")).toBe("month");
    expect(cubDayOn("2026-06-03", "2026-09-11")).toBe("hundred");
    expect(cubDayOn("2026-06-03", "2026-09-10")).toBeNull();
  });

  it("needs the day of birth", () => {
    expect(cubDayOn("2026-06", "2026-07-03")).toBeNull();
    expect(cubDayOn(null, "2026-07-03")).toBeNull();
  });
});

describe("visitNumbers", () => {
  it("numbers each place's visits by day, then by when they were recorded", () => {
    const numbers = visitNumbers([
      { checkinId: "c3", placeId: "ueno", visitedOn: "2026-05-01" },
      { checkinId: "c1", placeId: "ueno", visitedOn: "2025-05-01" },
      { checkinId: "c2b", placeId: "ueno", visitedOn: "2025-06-01", createdAt: "2025-06-01T10:00:00Z" },
      { checkinId: "c2a", placeId: "ueno", visitedOn: "2025-06-01", createdAt: "2025-06-01T09:00:00Z" },
      { checkinId: "d1", placeId: "chengdu", visitedOn: "2026-01-01" },
    ]);
    expect(Object.fromEntries(numbers)).toEqual({ c1: 1, c2a: 2, c2b: 3, c3: 4, d1: 1 });
  });

  it("says the first time back as 回到", () => {
    expect(visitTitle(1, "上野动物园")).toBe("第一次来到上野动物园");
    expect(visitTitle(2, "上野动物园")).toBe("第一次回到上野动物园");
    expect(visitTitle(5, "上野动物园")).toBe("第 5 次来到上野动物园");
  });
});

describe("personalMilestones", () => {
  const entries = Array.from({ length: 12 }, (_, index) => ({
    pandaId: `p${index + 1}`,
    number: index + 1,
    firstOn: `2026-0${index < 9 ? 1 : 2}-${String((index % 9) + 10)}T08:00:00Z`,
  }));
  const panda = (id: string) => ({ name: `熊猫${id}`, slug: `slug-${id}` });
  const place = (id: string) => (id === "nameless" ? { name: null, slug: null } : { name: "上野动物园", slug: id });

  it("marks the configured numbers only, newest first", () => {
    const out = personalMilestones({ entries, visits: [], panda, place });
    expect(out.map((item) => item.title)).toEqual(["第 10 只熊猫", "第一只熊猫"]);
    expect(out[0]).toMatchObject({ date: "2026-02-10", subject: { kind: "panda", id: "p10", slug: "slug-p10" } });
  });

  it("marks the first time back and the 5th at a place, not the first visit", () => {
    const visits = Array.from({ length: 6 }, (_, index) => ({
      checkinId: `c${index}`,
      placeId: "ueno",
      visitedOn: `2026-03-0${index + 1}`,
    }));
    const out = personalMilestones({ entries: [], visits, panda, place });
    expect(out.map((item) => item.title)).toEqual(["第 5 次来到上野动物园", "第一次回到上野动物园"]);
  });

  it("leaves out a place with no name to say", () => {
    const visits = [
      { checkinId: "c1", placeId: "nameless", visitedOn: "2026-03-01" },
      { checkinId: "c2", placeId: "nameless", visitedOn: "2026-03-02" },
    ];
    expect(personalMilestones({ entries: [], visits, panda, place })).toEqual([]);
  });

  it("keeps every number in one config, with no goal past the counts", () => {
    expect(MILESTONE_CONFIG.pandas).toEqual([1, 10, 50, 100, 200]);
    expect(Object.fromEntries(milestoneNumbers(entries))).toEqual({ p1: 1, p10: 10 });
  });
});
