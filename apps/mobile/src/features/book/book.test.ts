import { describe, expect, it } from "vitest";

import { baseGroups, buildLifeList, entryDetail, filterEntries, mergeGames, monthDay, nearlyKnown, wallNote } from "./book";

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

  it("counts 见过 and 认出 separately, so one panda can be both", () => {
    expect([list.seenCount, list.recognizedCount]).toEqual([2, 2]);
    expect(filterEntries(list.entries, "seen").map((entry) => entry.pandaId)).toEqual(["meng-lan", "he-hua"]);
    expect(filterEntries(list.entries, "recognized").map((entry) => entry.pandaId)).toEqual(["meng-lan", "fu-bao"]);
  });

  it("falls back to when a 见过 was recorded when it has no day", () => {
    const only = buildLifeList([], [{ pandaId: "a", seenOn: null, firstSeenAt: "2026-10-26T01:00:00Z" }]);
    expect(only.entries[0]!.firstOn).toBe("2026-10-26");
  });

  it("says when and where, and how often a game brought it back", () => {
    const names = (id: string) => (id === "chengdu" ? "成都基地" : null);
    const [mengLan, fuBao, heHua] = list.entries;
    expect(entryDetail(heHua!, names)).toBe("7月12日在成都基地见过");
    expect(entryDetail(fuBao!, names)).toBe("7月20日每日一猫认出，遇到 3 次");
    expect(entryDetail(mengLan!, names)).toBe("7月30日见过　9月9日认脸时认出");
    expect(monthDay("2026-01-05")).toBe("1月5日");
  });
});

describe("mergeGames", () => {
  const face = (pandaId: string, firstMetAt: string, timesMet = 1) => ({ pandaId, firstGame: "guess_panda" as const, firstMetAt, timesMet });

  it("keeps the faces a guest named after signing in, each once and with its first day", () => {
    const merged = mergeGames([face("a", "2026-09-09T08:00:00Z", 2), face("b", "2026-05-01T08:00:00Z")], [face("a", "2026-08-01"), face("c", "2026-10-01")]);
    expect(merged).toEqual([face("a", "2026-08-01", 3), face("b", "2026-05-01T08:00:00Z"), face("c", "2026-10-01")]);
  });
});

describe("baseGroups", () => {
  const places = new Map([
    ["cd", { slug: "chengdu", placeType: "facility", name: "成都基地" }],
    ["bfx", { slug: "bifengxia", placeType: "facility", name: "碧峰峡" }],
    ["ueno", { slug: "ueno", placeType: "facility", name: "上野动物园" }],
    ["cn", { slug: "china", placeType: "coarse_location", name: "中国" }],
  ]);
  const groups = baseGroups(
    [
      { id: "a", placeId: "cd" },
      { id: "b", placeId: "cd" },
      { id: "c", placeId: "bfx" },
      { id: "d", placeId: "cn" },
      { id: "e", placeId: null },
    ],
    places,
    new Set(["a"]),
    [
      { placeId: "ueno", visitedOn: "2025-04-03" },
      { placeId: "cd", visitedOn: "2025-12-31" },
      { placeId: "cd", visitedOn: "2026-10-26" },
    ],
  );

  it("counts only the pandas living at a base now, and keeps places visited with nobody left", () => {
    expect(groups.map((group) => [group.title, group.known, group.members.length, group.visitedOn])).toEqual([
      ["成都基地", 1, 2, "2026-10-26"],
      ["上野动物园", 0, 0, "2025-04-03"],
      ["碧峰峡", 0, 1, null],
    ]);
  });

  it("finds the base with the fewest left to know", () => {
    expect(nearlyKnown(groups)?.title).toBe("成都基地");
    expect(nearlyKnown(groups.slice(1))).toBeNull();
    expect(nearlyKnown([{ ...groups[0]!, known: 2 }])).toBeNull();
  });
});

it("notes under a face how or when the fan met it", () => {
  const [entry] = buildLifeList(
    [{ pandaId: "a", firstGame: "guess_panda", firstMetAt: "2025-06-01T08:00:00Z", timesMet: 1 }],
    [{ pandaId: "a", seenOn: "2026-08-14", placeId: null, firstSeenAt: "2026-08-14T01:00:00Z" }],
  ).entries;
  expect(wallNote(entry!, "all", "2026")).toBe("见过");
  expect(wallNote(entry!, "seen", "2026")).toBe("8月14日");
  expect(wallNote(entry!, "recognized", "2026")).toBe("2025年6月1日");
});

describe("the day of a record", () => {
  it("is the fan's own day, not the one in UTC", () => {
    const zone = process.env.TZ;
    process.env.TZ = "Asia/Shanghai";
    try {
      const [entry] = buildLifeList([{ pandaId: "a", firstGame: "guess_panda", firstMetAt: "2026-12-31T22:30:00Z", timesMet: 1 }], []).entries;
      expect(entry!.firstOn).toBe("2027-01-01");
      expect(wallNote(entry!, "recognized", "2027")).toBe("1月1日");
    } finally {
      process.env.TZ = zone;
      if (zone === undefined) delete process.env.TZ;
    }
  });
});
