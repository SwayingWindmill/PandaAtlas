import { describe, expect, it } from "vitest";

import { buildLifeList } from "./book";

describe("buildLifeList", () => {
  const list = buildLifeList(
    [
      { pandaId: "fu-bao", firstGame: "daily_panda", firstMetAt: "2026-07-20T08:00:00Z", timesMet: 3 },
      { pandaId: "meng-lan", firstGame: "guess_panda", firstMetAt: "2026-09-09T08:00:00Z", timesMet: 1 },
    ],
    [
      { pandaId: "he-hua", seenOn: "2026-07-12", placeId: "chengdu", firstSeenAt: "2026-07-12T10:00:00Z" },
      { pandaId: "meng-lan", seenOn: "2026-07-30", placeId: null, firstSeenAt: "2026-07-30T10:00:00Z" },
    ],
  );

  it("lists each panda once, newest first, numbered in the order they were first met", () => {
    expect(list.entries.map((entry) => [entry.pandaId, entry.number, entry.firstOn])).toEqual([
      ["meng-lan", 3, "2026-07-30"],
      ["fu-bao", 2, "2026-07-20"],
      ["he-hua", 1, "2026-07-12"],
    ]);
  });

  it("falls back to when a 见过 was recorded when it has no day", () => {
    const only = buildLifeList([], [{ pandaId: "a", seenOn: null, firstSeenAt: "2026-10-26T01:00:00Z" }]);
    expect(only.entries[0]!.firstOn).toBe("2026-10-26");
  });
});
