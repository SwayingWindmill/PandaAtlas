import { describe, expect, it } from "vitest";

import type { PandaListItem } from "@/features/pandas/pandas";

import { birthdayMates, nextBirthdays, pandaNow, parseMyPanda, suggestedPandas } from "./my-panda";

function panda(id: string, over: Partial<PandaListItem> = {}): PandaListItem {
  return {
    id,
    slug: id,
    name: id,
    sex: null,
    birthDate: null,
    alive: true,
    deceased: false,
    place: null,
    placeId: null,
    area: null,
    hasFullBleedCover: false,
    terms: [],
    initials: [],
    ...over,
  };
}

const BEIJING = { slug: "beijing-zoo", placeType: "facility", countryCode: "CN", latitude: 39.9, longitude: 116.3 };
/** 12:00 in Beijing on 2026-12-25. */
const NOON = new Date("2026-12-25T04:00:00Z");
const TODAY = Date.UTC(2026, 11, 25);

describe("parseMyPanda", () => {
  it("reads back what was stored, and nothing else", () => {
    expect(parseMyPanda('{"id":"1","slug":"meng-lan","name":"萌兰"}')).toEqual({ id: "1", slug: "meng-lan", name: "萌兰" });
    for (const stored of [null, "", "null", "[]", "{", '{"id":"1"}']) expect(parseMyPanda(stored)).toBeNull();
  });
});

describe("pandaNow", () => {
  it("counts days and tells the time for a living panda", () => {
    const now = pandaNow({ alive: true, birthDate: "2025-12-25" }, BEIJING, NOON);
    expect(now.age).toEqual({ days: 366, years: 1, untilBirthday: 0 });
    expect(now.clock).toMatchObject({ time: "12:00", dark: false });
    expect(now.clock?.doing).toMatch(/^大概在/);
  });

  it("says nothing about now for a panda not recorded as alive", () => {
    expect(pandaNow({ alive: false, birthDate: "2015-07-04" }, BEIJING, NOON)).toEqual({ age: null, clock: null });
  });

  it("leaves out what is not known", () => {
    expect(pandaNow({ alive: true, birthDate: "2015" }, undefined, NOON)).toEqual({ age: null, clock: null });
    expect(pandaNow({ alive: true, birthDate: null }, { ...BEIJING, placeType: "coarse_location" }, NOON).clock).toBeNull();
  });
});

describe("birthdays", () => {
  const all = [
    panda("a", { birthDate: "2020-07-04" }),
    panda("b", { birthDate: "2015-07-04" }),
    panda("gone", { birthDate: "2010-07-04", alive: false, deceased: true }),
    panda("today", { birthDate: "2024-12-25" }),
    panda("newborn", { birthDate: "2026-12-25" }),
    panda("year only", { birthDate: "2015" }),
  ];

  it("names only living pandas born on the same day", () => {
    expect(birthdayMates(all[0]!, all)).toEqual(["b"]);
    expect(birthdayMates(all[5]!, all)).toEqual([]);
  });

  it("lists the next ones, soonest first, with the age they turn", () => {
    expect(nextBirthdays(all, TODAY, 10).map(({ panda: { id }, inDays, age }) => [id, inDays, age])).toEqual([
      ["today", 0, 2],
      ["a", 191, 7],
      ["b", 191, 12],
    ]);
    expect(nextBirthdays(all, TODAY, 1)).toHaveLength(1);
  });
});

describe("suggestedPandas", () => {
  it("offers the well-known ones that are published and alive, in their own order", () => {
    const shown = suggestedPandas([panda("x"), panda("meng-lan"), panda("fu-bao", { alive: false })]);
    expect(shown.map(({ panda: { slug } }) => slug)).toEqual(["meng-lan"]);
    expect(shown[0]?.pick?.slug).toBe("meng-lan");
  });

  it("offers any living ones when none of those are published", () => {
    expect(suggestedPandas([panda("x"), panda("y", { alive: false })])).toEqual([{ panda: panda("x"), pick: null }]);
  });
});
