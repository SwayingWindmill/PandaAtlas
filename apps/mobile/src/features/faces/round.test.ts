import { describe, expect, it } from "vitest";

import type { Panda } from "@/features/roster/roster";

import { facesOf, optionsFor } from "./round";

const pandas: Panda[] = Array.from({ length: 11 }, (_, index) => ({ id: `id-${index}`, slug: `p${index}`, name: `${index}`, birthDate: null, home: null, hasFullBleedCover: false }));
const ids = (list: readonly Panda[]) => list.map(({ id }) => id);

describe("the faces of a day", () => {
  it("are the same three for everyone, in whatever order the pandas arrive", () => {
    expect(ids(facesOf("2026-12-26", 0, [...pandas].reverse()))).toEqual(ids(facesOf("2026-12-26", 0, pandas)));
    expect(new Set(ids(facesOf("2026-12-26", 0, pandas))).size).toBe(3);
  });

  it("change from day to day and go through every panda before one comes back", () => {
    const days = Array.from({ length: 20 }, (_, day) => ids(facesOf(`2026-12-${day + 1}`, 0, pandas)).join());
    expect(new Set(days).size).toBeGreaterThan(15);
    const first = [0, 1, 2].flatMap((round) => ids(facesOf("2026-12-26", round, pandas)));
    expect(new Set(first).size).toBe(9);
  });

  it("each come with the answer once among four, not always at the same place", () => {
    const places = pandas.map((panda) => {
      const options = optionsFor(panda, pandas, "2026-12-26");
      expect(new Set(ids(options)).size).toBe(4);
      return options.indexOf(panda);
    });
    expect(places).not.toContain(-1);
    expect(new Set(places).size).toBeGreaterThan(2);
  });

  it("never stand beside one that has nearly the same face", () => {
    const alike = ["p1", "p2", "p3", "p4"];
    for (let day = 0; day < 30; day++) {
      const options = optionsFor(pandas[0]!, pandas, `${day}`, alike);
      expect(options).toHaveLength(4);
      expect(options.filter(({ slug }) => alike.includes(slug))).toEqual([]);
    }
  });
});
