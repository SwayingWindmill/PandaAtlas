import { describe, expect, it } from "vitest";

import { addDays, addMonths, cubDayOn, visitNumbers } from "./milestones";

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
});
