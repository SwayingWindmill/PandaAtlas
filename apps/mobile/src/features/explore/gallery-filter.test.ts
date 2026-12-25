import { describe, expect, it } from "vitest";

import type { PandaListItem } from "@/features/pandas/pandas";

import { pickStarStrip } from "./gallery-filter";

function makePanda(
  slug: string,
  opts: Partial<Pick<PandaListItem, "area" | "hasFullBleedCover" | "deceased">> = {},
): PandaListItem {
  return {
    id: `id-${slug}`,
    slug,
    name: slug,
    sex: null,
    birthDate: "2020-07-04",
    alive: !opts.deceased,
    deceased: opts.deceased ?? false,
    place: opts.area === "海外" ? "史密森国家动物园" : "成都大熊猫基地",
    placeId: null,
    area: opts.area ?? "成都",
    hasFullBleedCover: opts.hasFullBleedCover ?? false,
    terms: [slug],
    initials: [],
  };
}

describe("pickStarStrip", () => {
  it("prioritizes curated star pandas and excludes deceased pandas", () => {
    const pandas = [
      makePanda("random-one", { hasFullBleedCover: true }),
      makePanda("meng-lan"),
      makePanda("he-hua-chengdu"),
      makePanda("fu-bao", { deceased: true }),
    ];
    expect(pickStarStrip(pandas, [], 10).map((p) => p.slug)).toEqual([
      "he-hua-chengdu",
      "meng-lan",
      "random-one",
    ]);
  });
});
