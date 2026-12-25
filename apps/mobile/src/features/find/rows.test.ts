import type { components } from "@zhipanda/api-client";
import { describe, expect, it, vi } from "vitest";

import type { PandaListItem } from "@/features/pandas/pandas";

import { EVERY_FACE, faceRows, filterFaces, homeRows, matchPlaces, yearRows } from "./rows";

vi.mock("@/lib/api", () => ({ api: {} }));

type Place = components["schemas"]["PublicPlaceSummaryDto"];

const panda = (slug: string, rest: Partial<PandaListItem> = {}): PandaListItem => ({
  id: slug,
  slug,
  name: slug,
  sex: null,
  birthDate: null,
  place: null,
  placeId: null,
  studbookNumber: null,
  alive: true,
  deceased: false,
  hasFullBleedCover: false,
  terms: [],
  initials: [],
  ...rest,
});
const place = (slug: string, countryCode: string, longitude: number, latitude: number): [string, Place] => [
  slug,
  { placeId: slug, slug, placeType: "facility", nameZh: slug, countryCode, longitude, latitude } as Place,
];
const places = new Map([
  place("chengdu", "CN", 104, 30.7),
  place("yaan", "CN", 103, 30),
  place("berlin", "DE", 13.3, 52.5),
  ["china", { placeId: "china", slug: "china", placeType: "coarse_location", nameEn: "China", countryCode: "CN" } as Place],
]);
/** Nine in the evening in China, two in the afternoon in Berlin. */
const NOW = new Date("2026-07-20T13:00:00Z");

it("gives a clock the light of the home with the most pandas", () => {
  const far = new Map([...places, place("urumqi", "CN", 87.6, 43.8)]);
  const pandas = [panda("a", { placeId: "chengdu" }), panda("b", { placeId: "chengdu" }), panda("c", { placeId: "urumqi" })];
  const [clock, ...homes] = homeRows(pandas, far, NOW);
  expect(clock).toMatchObject({ kind: "clock", dark: true, mixed: true });
  expect(homes).toMatchObject([{ key: "chengdu", dark: true }, { key: "urumqi", dark: false }]);
});

describe("homeRows", () => {
  const rows = homeRows(
    [
      panda("old", { placeId: "chengdu", birthDate: "2010-01-01" }),
      panda("born-today", { placeId: "chengdu", birthDate: "2020-07-20" }),
      panda("newborn", { placeId: "chengdu", birthDate: "2026-07-20" }),
      panda("neighbour", { placeId: "yaan" }),
      panda("abroad", { placeId: "berlin" }),
      panda("dead", { placeId: "berlin", alive: false, deceased: true }),
      panda("unknown", { placeId: "berlin", alive: false }),
      panda("somewhere", { placeId: "china" }),
      panda("nowhere"),
    ],
    places,
    NOW,
  );

  it("puts each home under the time it is there, dark where the sun is down", () => {
    expect(rows.map((row) => (row.kind === "clock" ? [row.city, row.time, row.dark] : row.kind === "home" ? [row.home.slug, row.dark] : []))).toEqual([
      ["北京", "21:00", true],
      ["chengdu", true],
      ["yaan", true],
      ["柏林", "15:00", false],
      ["berlin", false],
    ]);
  });

  it("names only the living pandas with a published home, the youngest first", () => {
    expect(rows.flatMap((row) => (row.kind === "home" ? [row.home.pandas.map(({ slug }) => slug)] : []))).toEqual([
      ["newborn", "born-today", "old"],
      ["neighbour"],
      ["abroad"],
    ]);
  });

  it("marks a birthday, but not the day of birth itself", () => {
    expect(rows.flatMap((row) => (row.kind === "home" ? [...row.birthdays] : []))).toEqual(["born-today"]);
  });
});

it("groups the pandas by year of birth, the latest first, and leaves out those without one", () => {
  const rows = yearRows([panda("a", { birthDate: "2019-08" }), panda("b", { birthDate: "2020-01-02" }), panda("c"), panda("d", { birthDate: "2020-07-20" })]);
  expect(rows.map(({ year, pandas }) => [year, pandas.map(({ slug }) => slug)])).toEqual([
    ["2020", ["d", "b"]],
    ["2019", ["a"]],
  ]);
});

it("fills the wall row by row", () => {
  expect(faceRows([panda("a"), panda("b"), panda("c")], 2).map((row) => row.kind === "faces" && row.pandas.length)).toEqual([2, 1]);
  expect(faceRows([], 4)).toEqual([]);
});

it("counts a panda nobody knows to be alive as neither living nor deceased", () => {
  const pandas = [panda("alive", { sex: "male" }), panda("dead", { alive: false, deceased: true }), panda("unknown", { alive: false, sex: "male" })];
  const shown = (filter: Partial<typeof EVERY_FACE>) => filterFaces(pandas, { ...EVERY_FACE, ...filter }, new Set(["dead"])).map(({ slug }) => slug);
  expect(shown({})).toEqual(["alive", "dead", "unknown"]);
  expect(shown({ life: "alive" })).toEqual(["alive"]);
  expect(shown({ life: "deceased" })).toEqual(["dead"]);
  expect(shown({ life: "alive", sex: "male" })).toEqual(["alive"]);
  expect(shown({ twins: true })).toEqual(["dead"]);
});

it("finds the places a search names, the closest name first", () => {
  const venue = (slug: string, nameZh: string) => ({ institutionId: slug, slug, nameZh });
  const institutions = [venue("a", "上海动物园"), venue("b", "动物园"), venue("c", "动物园之友")];
  expect(matchPlaces(institutions, "动物园").map(({ slug }) => slug)).toEqual(["b", "c", "a"]);
  expect(matchPlaces(institutions, " ")).toEqual([]);
  const inEnglish = [{ ...venue("d", "成都大熊猫繁育研究基地"), nameEn: "Chengdu Research Base" }];
  expect(matchPlaces(inEnglish, "he")).toEqual([]);
  expect(matchPlaces(inEnglish, "ch")).toHaveLength(1);
  expect(matchPlaces(inEnglish, "research")).toHaveLength(1);
  const abroad = [{ ...venue("e", "柏林动物园"), countryCode: "DE" }, { ...venue("f", "德国馆"), countryCode: "CN" }];
  expect(matchPlaces(abroad, "德国").map(({ slug }) => slug)).toEqual(["f", "e"]);
});
