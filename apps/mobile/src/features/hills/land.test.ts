import { describe, expect, it } from "vitest";

import { type Sitter, birthdaysAt, byHome, byYear, crowdSize, seat, seatCrowd, sizeFor } from "./land";
import { crowdFor, nextFace } from "./round";

const home = (slug: string, lng: number, timeZone: string | null = null) => ({ slug, name: slug, lat: 30, lng, timeZone, venue: null, stream: null });
const panda = (id: string, at: ReturnType<typeof home> | null, birthDate: string | null = null): Sitter => ({ id, slug: id, name: id, birthDate, home: at, shape: 0.9, size: 1 });

const TOKYO = home("tokyo", 139);
const CHENGDU = home("chengdu", 104);
const MANY = Array.from({ length: 24 }, (_, n) => panda(`c${n}`, CHENGDU, `20${10 + (n % 3)}-07-01`));
const ALL = [panda("lost", null), ...MANY, panda("t", TOKYO, "2017-06-12")];
const everyone = ALL.map((_, index) => index);

describe("hills", () => {
  it("knows whose birthday it is where they live, and says nothing of a day that is not recorded", () => {
    const pandas = [panda("lost", null), panda("t", home("tokyo", 139, "Asia/Tokyo"), "2017-06-12"), panda("c", CHENGDU, "2018-06"), panda("new", CHENGDU, "2026-06-12")];
    expect(birthdaysAt(pandas, Date.parse("2026-06-11T15:30:00Z"))).toEqual([{ index: 1, age: 9 }]);
    expect(birthdaysAt(pandas, Date.parse("2026-06-12T15:30:00Z"))).toEqual([]);
  });

  it("runs from east to west and leaves out a panda whose home is not known", () => {
    const groups = byHome(ALL, everyone);
    expect(groups.map((group) => group.key)).toEqual(["tokyo", "chengdu"]);
    expect(groups.flatMap((group) => group.who)).not.toContain(0);
  });

  it("gives every panda one seat, and a big home more than one row", () => {
    const land = seat(ALL, byHome(ALL, everyone), "home", true);
    const seated = land.rows.flatMap((row) => row.who);
    expect([...seated].sort((a, b) => a - b)).toEqual(everyone.slice(1));
    expect(land.rows.filter((row) => row.group.key === "chengdu").length).toBeGreaterThan(1);
    expect(land.rows.map((row) => row.at)).toEqual([...land.rows.map((row) => row.at)].sort((a, b) => a - b));
  });

  it("puts the youngest first and those without a birth date last", () => {
    expect(byYear(ALL).map((group) => group.key)).toEqual(["2017", "2012", "2011", "2010", "0"]);
  });

  it("draws a cub smaller until it is grown", () => {
    const now = Date.parse("2026-12-26");
    expect(sizeFor("2026-07-01", now)).toBeLessThan(sizeFor("2025-07-01", now));
    expect(sizeFor("2019", now)).toBe(1);
    expect(sizeFor(null, now)).toBe(1);
  });
});

describe("a round of finding a face", () => {
  it("asks for an unknown face first and never the same one twice in a row", () => {
    expect(nextFace(["a", "b", "c"], new Set(["a"]), "b", () => 0)).toBe(2);
    expect(nextFace(["a", "b"], new Set(["a", "b"]), "a", () => 0)).toBe(1);
  });

  it("hides it once in a crowd that grows", () => {
    for (const round of [0, 3, 8]) {
      const crowd = crowdFor(ALL.length, 5, round);
      expect(crowd.filter((index) => index === 5)).toHaveLength(1);
      expect(new Set(crowd).size).toBe(crowd.length);
      const land = seatCrowd(crowd, round, CHENGDU, null);
      expect(land.rows.flatMap((row) => row.who)).toEqual(crowd);
    }
    expect(crowdSize(8).across * crowdSize(8).down).toBeGreaterThan(crowdSize(0).across * crowdSize(0).down);
  });
});
