import { readdirSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { News } from "@/features/news/news";
import type { Panda } from "@/features/roster/roster";

import { type Moment, type Picture, askMoments, awakeMoments, mineMoments, strangerMoments, watched } from "./frames";
import { type Room, cut, framesOf, jobsOf } from "./jobs";

vi.mock("@/lib/api", () => ({ authedApi: {} }));

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 16:20 in Beijing, when pandas there eat. */
const NOW = Date.parse("2026-12-29T08:20:00Z");
const WEEK = { now: NOW, days: 7 };

function panda(slug: string, more: Partial<Panda> = {}, timeZone: string | null = "Asia/Shanghai"): Panda {
  return { id: slug, slug, name: slug, birthDate: "2023-07-07", hasFullBleedCover: true, home: { slug: "base", lat: 0, lng: 0, venue: null, stream: null, name: "基地", mark: "基地", abroad: false, timeZone }, ...more };
}

const back = { id: "back", pandas: [{ id: "rui", slug: "rui", name: "rui" }], happenedOn: "2026-12-15", title: "从韩国回到四川", line: "住进绵阳基地。", ongoing: true, count: { label: "回国", since: "2026-12-15", days: null } } as unknown as News;
const at = (moments: readonly Moment[], time: number) => moments.filter((moment) => moment.at <= time).at(-1)!;
const named = (moment: Moment) => moment.pictures[""] as Extract<Picture, { kind: "named" }>;

beforeAll(() => vi.stubEnv("TZ", "Asia/Shanghai"));
afterAll(() => vi.unstubAllEnvs());

describe("the fan's own panda", () => {
  const rui = panda("rui");

  it("eats and rests by the clock where it lives", () => {
    const moments = mineMoments(rui, [], WEEK);
    expect(named(at(moments, NOW))).toMatchObject({ word: "rui", icon: "twig" });
    expect(named(at(moments, NOW + 7 * HOUR))).toMatchObject({ word: "rui", icon: "moon", asleep: true });
    const there = mineMoments(panda("bao", {}, "America/New_York"), [], WEEK);
    // 3:20 in Washington.
    expect(named(at(there, NOW))).toMatchObject({ icon: "twig" });
  });

  it("says nothing of what it does where nobody knows the time there", () => {
    const [first] = mineMoments(panda("wild", { home: null }), [], WEEK);
    expect(named(first!)).toMatchObject({ line: "看看它的故事", icon: undefined });
  });

  it("counts the days of what goes on, one more after midnight", () => {
    const moments = mineMoments(rui, [back], WEEK);
    expect(named(at(moments, NOW))).toMatchObject({ word: "15", tone: "number", more: "从韩国回到四川" });
    expect(named(at(moments, NOW + DAY))).toMatchObject({ word: "16" });
  });

  it("counts down to its birthday, and marks the day", () => {
    const moments = mineMoments(panda("rui", { birthDate: "2023-01-01" }), [back], WEEK);
    const day = named(at(moments, NOW + 3 * DAY));
    expect(day).toMatchObject({ word: "4岁", tone: "birthday" });
    expect(named(at(mineMoments(panda("rui", { birthDate: "2023-01-01" }), [], WEEK), NOW))).toMatchObject({ word: "3", line: "天后，rui过生日" });
  });

  it("claims nothing after the last day", () => {
    const last = mineMoments(rui, [back], WEEK).at(-1)!;
    expect(named(last)).toMatchObject({ word: "rui", tone: "name", line: "点一下，看看它" });
    expect(last.at - NOW).toBeGreaterThan(6.9 * DAY);
  });
});

describe("a fan without a panda", () => {
  it("meets another one every day", () => {
    const moments = strangerMoments(["a", "b", "c", "d"].map((slug) => panda(slug)), () => true, WEEK);
    expect(moments).toHaveLength(7);
    expect(moments[0]).toMatchObject({ to: "zhipanda://choose", pictures: { "": { line: "做我的熊猫" } } });
    expect(new Date(moments[1]!.at).toISOString()).toBe("2026-12-29T16:00:00.000Z");
  });
});

describe("who is awake", () => {
  const roster = [panda("a"), panda("b"), panda("c"), panda("d"), panda("ny", {}, "America/New_York"), panda("madrid", {}, "Europe/Madrid"), panda("lost", {}, null)];

  it("takes those a fan follows, then others from other clocks", () => {
    const four = watched(roster, new Set(["a", "lost"]), "b", () => true).map(({ slug }) => slug);
    expect(four).toHaveLength(4);
    expect(four[0]).toBe("a");
    expect(four).toEqual(expect.arrayContaining(["ny", "madrid"]));
    expect(four).not.toContain("b");
    expect(four).not.toContain("lost");
  });

  it("changes when one of them does, and ends without a claim", () => {
    const moments = awakeMoments(watched(roster, new Set(), undefined, () => true), WEEK);
    const states = moments.map(({ pictures }) => JSON.stringify(pictures));
    expect(states.every((state, index) => state !== states[index - 1])).toBe(true);
    expect((moments.at(-1)!.pictures[""] as Extract<Picture, { kind: "awake" }>).pandas.every(({ activity }) => activity === null)).toBe(true);
  });

  it("is empty without anyone to show", () => expect(awakeMoments([], WEEK)).toEqual([]));
});

describe("the question of the day", () => {
  const roster = ["a", "b", "c", "d", "e"].map((slug) => panda(slug));
  const moments = askMoments(roster, WEEK);

  it("asks about one of three, another day by day", () => {
    expect(moments).toHaveLength(8);
    for (const { asks, pictures } of moments.slice(0, 7)) {
      const ask = pictures[""] as Extract<Picture, { kind: "ask" }>;
      expect(new Set(ask.options).size).toBe(3);
      expect(ask.options[asks!.right]).toBe(asks!.slug);
    }
  });

  it("asks everyone the same, whatever order the pandas come in", () => {
    expect(askMoments([...roster].reverse(), WEEK).map(({ asks }) => asks)).toEqual(moments.map(({ asks }) => asks));
  });

  it("never has two of one name", () => {
    expect(askMoments([panda("a"), panda("b", { name: "a" }), panda("c")], WEEK)).toEqual([]);
  });

  it("has a picture for each way to answer", () => {
    const { right } = moments[0]!.asks!;
    const [one, other] = [0, 1, 2].filter((index) => index !== right);
    expect(Object.keys(moments[0]!.pictures).sort()).toEqual(["", `${one}`, `${other}`, `${one}${other}`, "Right", "Who"].sort());
  });
});

describe("pictures and their files", () => {
  const medium: Room = { size: "medium", width: 338, height: 158 };
  const small: Room = { size: "small", width: 158, height: 158 };
  const moments = askMoments(["a", "b", "c"].map((slug) => panda(slug)), { now: NOW, days: 1 });

  it("draws the same picture once", () => {
    const twice = mineMoments(panda("rui"), [], WEEK);
    expect(twice.length).toBeGreaterThan(20);
    expect(jobsOf(twice, [medium], "1").length).toBeLessThan(6);
    expect(jobsOf(twice, [medium], "1")[0]!.key).not.toBe(jobsOf(twice, [medium], "2")[0]!.key);
  });

  it("only asks who it is on a small one", () => {
    expect(jobsOf(moments.slice(0, 1), [small], "1").map(({ picture }) => picture.kind)).toEqual(["who"]);
    expect(jobsOf(moments.slice(0, 1), [medium], "1")).toHaveLength(5);
  });

  it("goes on with what is always true where a picture is missing", () => {
    const twice = mineMoments(panda("rui"), [], WEEK);
    const keys = new Set([twice[0]!, twice.at(-1)!].flatMap((moment) => jobsOf([moment], [medium], "1")).map(({ key }) => key));
    const gap = twice.findIndex((moment) => jobsOf([moment], [medium], "1").some(({ key }) => !keys.has(key)));
    const frames = framesOf(twice, [medium], "1", (key) => (keys.has(key) ? key : undefined));
    expect(frames).toHaveLength(gap + 1);
    expect(frames.at(-1)).toMatchObject({ at: twice[gap]!.at, said: twice.at(-1)!.said });
  });

  it("ends with what is always true when there are too many", () => {
    const all = mineMoments(panda("rui"), [], WEEK);
    expect(cut(all, 1000)).toBe(all);
    expect(cut(all, 3)).toEqual([all[0], all[1], { ...all.at(-1)!, at: all[2]!.at }]);
  });

  it("does not count an answer for another three on the same day", () => {
    const [one, other] = [["a", "b", "c"], ["a", "b", "d"]].map((slugs) => askMoments(slugs.map((slug) => panda(slug)), WEEK)[0]!.asks!.id);
    expect(one).not.toBe(other);
  });

  it("leaves out what could not be drawn", () => {
    const first = jobsOf(moments, [medium], "1").find(({ picture }) => picture.kind === "ask" && picture.out.length === 0)!;
    const frames = framesOf(moments, [medium], "1", (key) => (key === first.key ? "file:///1.jpg" : undefined));
    expect(frames).toHaveLength(1);
    expect(frames[0]!.files).toEqual({ medium: "file:///1.jpg" });
  });
});

it("the phones get their own widgets", () => {
  // Metro looks for every kind of .ts before any .tsx, so a tiles.ts would win from tiles.android.tsx without a word.
  expect(readdirSync(import.meta.dirname).filter((file) => file.startsWith("tiles.")).sort()).toEqual(["tiles.android.tsx", "tiles.ios.tsx", "tiles.tsx"]);
});
