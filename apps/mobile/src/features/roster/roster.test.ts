import { describe, expect, it, vi } from "vitest";

import { type Home, type Panda, ageOf, birthdaysOn, byAge, byHome, comingBirthdays } from "./roster";

vi.mock("@/features/portraits/pictures", () => ({ PICTURES: { drawn: {} } }));
vi.mock("@/lib/api", () => ({ api: {} }));
vi.mock("@/lib/query-client", () => ({ queryClient: {} }));

const home = (slug: string, timeZone: string | null = null): Home => ({ slug, name: slug, lat: 30, lng: 104, timeZone, venue: null, stream: null, abroad: false });
const panda = (id: string, at: Home | null, birthDate: string | null = null, slug = id): Panda => ({ id, slug, name: id, birthDate, home: at });
const CHENGDU = home("chengdu", "Asia/Shanghai");
const TOKYO = home("tokyo", "Asia/Tokyo");

describe("the roster", () => {
  it("knows whose birthday it is where they live, and says nothing of a day that is not recorded", () => {
    const pandas = [panda("t", TOKYO, "2017-06-12"), panda("c", CHENGDU, "2018-06"), panda("new", CHENGDU, "2026-06-12"), panda("lost", null)];
    expect(birthdaysOn(pandas, new Date("2026-06-11T15:30:00Z")).map(({ panda: { id }, age }) => [id, age])).toEqual([["t", 9]]);
    expect(birthdaysOn(pandas, new Date("2026-06-12T15:30:00Z"))).toEqual([]);
  });

  it("counts the days to each next birthday, the nearest first, by the day where the panda lives", () => {
    const pandas = [panda("today", CHENGDU, "2018-06-12"), panda("past", CHENGDU, "2018-06-11"), panda("soon", TOKYO, "2017-06-14"), panda("newborn", CHENGDU, "2026-06-12"), panda("month", CHENGDU, "2018-06")];
    const now = new Date("2026-06-11T16:30:00Z");
    expect(comingBirthdays(pandas, now).map(({ panda: { id }, left, age }) => [id, left, age])).toEqual([["today", 0, 8], ["soon", 2, 9], ["past", 364, 9]]);
  });

  it("puts homes with a panda to look at first, then the fullest, and leaves out a panda whose home is not known", () => {
    const pandas = [panda("a", CHENGDU), panda("b", CHENGDU), panda("c", TOKYO, null, "drawn"), panda("lost", null)];
    expect(byHome(pandas).map((group) => [group.home.slug, group.pandas.length])).toEqual([["tokyo", 1], ["chengdu", 2]]);
  });

  it("puts the youngest first and those without a birth date last", () => {
    expect(byAge([panda("none", null), panda("old", null, "2005"), panda("cub", null, "2026-06-12")]).map(({ id }) => id)).toEqual(["cub", "old", "none"]);
  });

  it("tells an age only as closely as it is written down", () => {
    const now = new Date("2026-12-26T04:00:00Z");
    expect(ageOf(panda("a", CHENGDU, "2020-07-20"), now)).toBe("6 岁");
    expect(ageOf(panda("b", CHENGDU, "2026-06-12"), now)).toBe("不到 1 岁");
    expect(ageOf(panda("c", CHENGDU, "2016"), now)).toBe("2016 年生");
    expect(ageOf(panda("d", CHENGDU), now)).toBeNull();
  });
});
