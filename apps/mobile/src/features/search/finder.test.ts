import { describe, expect, it, vi } from "vitest";

import type { PandaListItem } from "@/features/pandas/pandas";
import type { Panda } from "@/features/roster/roster";

import { finderOf, whyFound } from "./finder";

vi.mock("@/features/portraits/heroes", () => ({ HEROES: {} }));
vi.mock("@/lib/api", () => ({ api: { GET: vi.fn() } }));

const NEW_YEAR = Date.UTC(2027, 0, 1);

const panda = (slug: string, name: string, latin: string, more: Partial<PandaListItem> = {}): PandaListItem => ({
  id: slug, slug, name, sex: null, birthDate: null, alive: true, deceased: false, place: null, placeId: null, hasFullBleedCover: false, latin, nicknames: [], also: [], ...more,
});
const home = { slug: "chengdu-research-base", venue: "chengdu", stream: null, name: "成都基地", mark: "成都", abroad: false, lat: 30, lng: 104, timeZone: null };
const heHua = panda("he-hua-chengdu", "和花", "He Hua", { nicknames: ["花花"], birthDate: "2020-07-04", place: "成都大熊猫繁育研究基地", studbookNumber: "#1237" });
const lives: Panda = { id: heHua.id, slug: heHua.slug, name: heHua.name, birthDate: heHua.birthDate, home, hasFullBleedCover: false };
const finder = finderOf([panda("hua-hua-1983", "花花", "Hua Hua", { alive: false }), heHua], [lives], new Map([["chengdu-research-base", "成都大熊猫繁育研究基地"]]));

const first = (query: string) => {
  const [hit] = finder.find(query, NEW_YEAR);
  return hit?.kind === "panda" ? [hit.panda.slug, whyFound(hit)] : hit?.place.name;
};

describe("the search of the App", () => {
  it("says what fans call a panda, its birthday or its studbook number when that is what was asked for", () => {
    expect(first("花花")).toEqual(["he-hua-chengdu", "大家叫它花花，2020 年出生，住在成都基地"]);
    expect(first("7月4日")).toEqual(["he-hua-chengdu", "2020 年 7 月 4 日出生，住在成都基地"]);
    expect(first("#1237")).toEqual(["he-hua-chengdu", "谱系号 1237，2020 年出生，住在成都基地"]);
  });

  it("finds a place by its short and its whole name", () => {
    expect(first("成都")).toBe("成都基地");
    expect(first("繁育研究")).toBe("成都基地");
    expect(finder.residentsOf("chengdu-research-base").map(({ slug }) => slug)).toEqual(["he-hua-chengdu"]);
  });
});
