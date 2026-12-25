import assert from "node:assert/strict";
import module from "node:module";
import test from "node:test";

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/")) return nextResolve(specifier, context);
    return { url: new URL(`../../${specifier.slice(2)}.ts`, import.meta.url).href, shortCircuit: true };
  },
});

const { birthYears, listPandas, pandaHomes } = await import("../../features/panda-index/panda-index.ts");
const { sharedClocks } = await import("@zhipanda/my-panda");
const { EVERY_PANDA, pandaIndexHref, parsePandaIndexQuery } = await import("../../features/panda-index/panda-index-query.ts");
const { isDark, zoneOffset } = await import("@zhipanda/my-panda");

const panda = (slug, more = {}) => ({
  id: slug, slug, legacy_slugs: [], name_zh: slug, name_en: null, gender: "unknown", status: "alive", birth_date: null, current_place: null,
  search_terms: [slug], ...more,
});
const place = (slug, country_code, position, place_type = "facility") => ({ canonical_slug: slug, country_code, position, place_type, names: [{ language: "en", value: slug }] });
const at = (slug, more) => ({ current_place: { slug }, ...more });

test("the sun is down where almanacs say so", () => {
  const berlin = { latitude: 52.51, longitude: 13.34 };
  // Berlin, 25 December 2026: sunrise 08:16, sunset 15:57 local time (UTC+1).
  assert.equal(isDark(new Date("2026-12-25T07:12:00Z"), berlin), true);
  assert.equal(isDark(new Date("2026-12-25T07:20:00Z"), berlin), false);
  assert.equal(isDark(new Date("2026-12-25T14:53:00Z"), berlin), false);
  assert.equal(isDark(new Date("2026-12-25T15:01:00Z"), berlin), true);
  // Midsummer noon in Adelaide, midnight in San Diego.
  assert.equal(isDark(new Date("2026-12-25T02:30:00Z"), { latitude: -34.91, longitude: 138.61 }), false);
  assert.equal(isDark(new Date("2026-12-25T08:00:00Z"), { latitude: 32.74, longitude: -117.15 }), true);
});

test("a zone is ahead of UTC by its own offset, half hours and summer time included", () => {
  assert.equal(zoneOffset(new Date("2026-12-25T02:30:20Z"), "Australia/Adelaide"), 630);
  assert.equal(zoneOffset(new Date("2026-07-01T23:50:00Z"), "America/New_York"), -240);
  assert.equal(zoneOffset(new Date("2026-12-31T23:50:00Z"), "Asia/Shanghai"), 480);
});

test("homes share a clock when it shows the same time, and only pandas known to be alive live in a place", () => {
  const homes = pandaHomes([
    panda("a", at("berlin")),
    panda("b", at("vienna", { birth_date: "2020-01-01" })), panda("c", at("vienna", { birth_date: "2021-01-01" })),
    panda("d", at("chengdu")), panda("gone", at("chengdu", { status: "deceased" })), panda("unclear", at("chengdu", { status: "unknown" })),
    panda("e", at("somewhere-in-china")), panda("f"),
  ], [
    place("berlin", "DE", { latitude: 52, longitude: 13 }), place("vienna", "AT", { latitude: 48, longitude: 16 }),
    place("chengdu", "CN", { latitude: 30, longitude: 104 }), place("somewhere-in-china", "CN", null, "coarse_location"), place("empty", "FR", null),
  ], "en");
  assert.deepEqual(homes.map((home) => [home.slug, home.pandas.map((item) => item.slug)]), [["vienna", ["c", "b"]], ["berlin", ["a"]], ["chengdu", ["d"]]]);
  const clocks = sharedClocks(homes, new Date("2026-12-25T07:00:00Z"));
  assert.deepEqual(clocks.map((clock) => [clock.offset, clock.timeZone, clock.homes.length]), [[60, "Europe/Vienna", 2], [480, "Asia/Shanghai", 1]]);
});

test("years come from any date that starts with one", () => {
  const years = birthYears([panda("a", { birth_date: "2016-05-01" }), panda("b", { birth_date: "2016" }), panda("c", { birth_date: "1980-09" }), panda("d")]);
  assert.deepEqual(years.map((year) => [year.year, year.pandas.map((item) => item.slug)]), [["2016", ["a", "b"]], ["1980", ["c"]]]);
});

test("a search goes by names, the exact name first, and never by the address of a page", () => {
  const pandas = [
    panda("ai-li-chengdu-2013", { name_zh: "艾莉", name_en: "Ai Li" }),
    panda("cheng-dui", { name_zh: "成对", name_en: "Cheng Dui" }),
    panda("chengdu-boy", { name_zh: "蓉生", name_en: "Rong Sheng", search_terms: ["chengdu-boy", "Chengdu"] }),
  ];
  const find = (q) => listPandas(pandas, { ...EVERY_PANDA, q }, "en").shown.map((item) => item.slug);
  assert.deepEqual(find("chengdu"), ["chengdu-boy", "cheng-dui"]);
  assert.deepEqual(find("AI LI"), ["ai-li-chengdu-2013"]);
  assert.deepEqual(find("2013"), []);
  assert.deepEqual(find("..."), []);
});

test("a page beyond the last shows the last", () => {
  const pandas = Array.from({ length: 50 }, (_, index) => panda(`p${index}`));
  const { page, pages, shown } = listPandas(pandas, { ...EVERY_PANDA, page: 9 }, "en");
  assert.deepEqual([page, pages, shown.length], [2, 2, 2]);
});

test("an address and what it asks for say the same", () => {
  for (const query of ["", "?by=year", "?by=name", "?q=mei+xiang", "?place=beijing-zoo&sex=male", "?born=2016&status=alive&page=2"]) {
    const parsed = parsePandaIndexQuery(Object.fromEntries(new URLSearchParams(query)));
    assert.equal(pandaIndexHref("zh", parsed), `/zh/pandas${query}`);
  }
  assert.equal(parsePandaIndexQuery({ status: "invalid", page: "0", place: "<b>", born: "12", facility: "x" }).view, "places");
});
