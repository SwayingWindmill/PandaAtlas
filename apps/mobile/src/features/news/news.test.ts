import { describe, expect, it } from "vitest";

import { type News, dayTold, inTwo, isHappening, isRecent, namesOf, tallyOf, toNews } from "./news";

const panda = (name: string, slug = name) => ({ id: slug, slug, name });
const HOME = { ongoing: true, count: { label: "回国", since: "2026-12-15", days: 30 }, happenedOn: "2026-12-15" };
const named = (...names: string[]) => namesOf({ pandas: names.map((name) => panda(name)) as News["pandas"] });

describe("toNews", () => {
  const item = { id: "a", happenedOn: "2026-12-15", title: "", line: "", ongoing: false, count: null, photos: [], sourceUrl: "", sourcePublisher: "", publishedOn: "", updatedAt: "" };

  it("keeps the pandas the app knows, and drops news about none of them", () => {
    const news = toNews([{ ...item, pandaSlugs: ["gone", "rui-bao"] }, { ...item, id: "b", pandaSlugs: ["gone"] }], [panda("睿宝", "rui-bao")]);
    expect(news.map(({ id, pandas }) => [id, pandas.map(({ name }) => name)])).toEqual([["a", ["睿宝"]]]);
  });
});

describe("the days of something that goes on", () => {
  it("are counted from the first one to the last one announced", () => {
    expect(tallyOf(HOME, "2026-12-14")).toBeNull();
    expect(tallyOf(HOME, "2026-12-15")).toEqual({ day: 1, days: 30, said: "回国第 1 天" });
    expect(tallyOf(HOME, "2027-01-13")?.day).toBe(30);
    expect(tallyOf(HOME, "2027-01-14")).toBeNull();
    expect(tallyOf({ count: null }, "2026-12-15")).toBeNull();
  });

  it("end together with it going on", () => {
    expect(isHappening(HOME, "2027-01-13")).toBe(true);
    expect(isHappening(HOME, "2027-01-14")).toBe(false);
    expect(isHappening({ ...HOME, count: null }, "2027-01-13")).toBe(true);
    expect(isHappening({ ...HOME, count: null }, "2027-01-14")).toBe(false);
    expect(isHappening({ ...HOME, ongoing: false }, "2026-12-16")).toBe(false);
  });
});

it("lets go of news after a month and a half", () => {
  const past = { ongoing: false, count: null, happenedOn: "2026-11-12" };
  expect(isRecent(past, "2026-12-27")).toBe(true);
  expect(isRecent(past, "2026-12-28")).toBe(false);
});

it("names one, two or more pandas", () => {
  expect(named("萌兰")).toBe("萌兰");
  expect(named("睿宝", "辉宝")).toBe("睿宝和辉宝");
  expect(named("和花", "和叶")).toBe("和花与和叶");
  expect(named("萌兰", "萌大", "吉年")).toBe("萌兰、萌大和吉年");
});

it("breaks a line at its comma, if it has one and both parts are short", () => {
  expect(inTwo("住进绵阳基地的隔离圈舍，至少 30 天。", 13)).toBe("住进绵阳基地的隔离圈舍，\n至少 30 天。");
  for (const whole of ["在雪地里打滚。", "住进绵阳基地里的隔离圈舍里，至少 30 天。", "不舒服，不见客，在治疗。"]) expect(inTwo(whole, 13)).toBe(whole);
});

it("tells the year only of days long gone", () => {
  expect(dayTold("2026-12-15", "2027-01-03")).toBe("12月15日");
  expect(dayTold("2026-01-03", "2027-01-03")).toBe("2026年1月3日");
});
