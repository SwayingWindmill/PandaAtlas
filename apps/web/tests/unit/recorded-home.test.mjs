import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import test from "node:test";

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/")) return nextResolve(specifier, context);
    const url = new URL(`../../${specifier.slice(2)}.ts`, import.meta.url);
    assert.ok(fs.existsSync(url), specifier);
    return { url: url.href, shortCircuit: true };
  },
});

const { recordedHome, recordedHomeLine } = await import("../../features/profile/recorded-home.ts");
const { byNextBirthday } = await import("../../features/my-pandas/panda-face-card.ts");
const { parseRecentPandas } = await import("../../features/preferences/recent-pandas.ts");

const fact = (fieldKey, value, status = "confirmed") => ({ fieldKey, value, status, lastVerifiedOn: "2026-08-01", conclusionVersion: 1 });
const panda = (...facts) => ({ pandaId: "p", canonicalSlug: "p", legacySlugs: [], names: [], facts });
const PLACES = [
  { placeId: "1", slug: "ccrcgp-bifengxia-base", placeType: "facility", nameZh: "雅安碧峰峡基地", nameEn: "CCRCGP Bifengxia Base", countryCode: "CN" },
  { placeId: "2", slug: "chengdu-research-base", placeType: "facility", nameZh: "成都大熊猫繁育研究基地", nameEn: "Chengdu Research Base of Giant Panda Breeding", countryCode: "CN" },
  { placeId: "3", slug: "china", placeType: "coarse_location", nameEn: "China", countryCode: "CN" },
  { placeId: "4", slug: "beijing-zoo", placeType: "facility", nameZh: "北京动物园", nameEn: "Beijing Zoo", countryCode: "CN" },
];

test("the newest record says where a panda was last written down to live", () => {
  const home = recordedHome(panda(
    fact("local.observed_location_2025", { facility: "Beijing Zoo", observed_date: "2025-03-01" }),
    fact("local.current_location_2026_08_20", { facility: "Chengdu Research Base of Giant Panda Breeding" }),
  ), PLACES, "zh");
  assert.deepEqual(home, { slug: "chengdu-research-base", name: "成都大熊猫繁育研究基地", seenOn: "2026-08-20", doubt: null });
  assert.equal(recordedHomeLine(home, "zh"), "2026年8月的记录里住在成都大熊猫繁育研究基地");
  assert.equal(recordedHomeLine({ name: "Beijing Zoo", seenOn: "2025" }, "en"), "Last recorded at Beijing Zoo in 2025");
  assert.equal(recordedHomeLine({ name: "Beijing Zoo", seenOn: null }, "en"), "Last recorded at Beijing Zoo");
});

test("a place is found under the other names that records use for it", () => {
  for (const facility of ["CCRCGP Ya’an Base", "CCRCGP Ya'an Base", "CCRCGP Ya’an Base (Bifengxia)"]) {
    assert.equal(recordedHome(panda(fact("local.current_location", { facility })), PLACES, "en").slug, "ccrcgp-bifengxia-base");
  }
  for (const facility of ["北京动物园亚运馆", "Beijing Zoo / 北京动物园", "Asian Games House, Beijing Zoo"]) {
    assert.equal(recordedHome(panda(fact("local.current_location", { facility })), PLACES, "zh").slug, "beijing-zoo", facility);
  }
  assert.equal(recordedHome(panda(fact("local.current_location", { facility: "China Conservation Center" })), PLACES, "en").slug, null);
});

test("a name nobody wrote in this language is shown as it was written", () => {
  const unknown = panda(fact("local.current_location", { facility: "Xiangshi Zoo" }));
  assert.equal(recordedHome(unknown, PLACES, "zh").name, "Xiangshi Zoo");
  assert.equal(recordedHome(unknown, PLACES, "en").name, "Xiangshi Zoo");
  assert.equal(recordedHome(panda(fact("local.current_location", { facility: "Panda House" })), PLACES, "en"), null);
});

test("a panda that has left or moved since is not shown at the old place", () => {
  const seen = fact("local.observed_location_2025_08_01", { facility: "Beijing Zoo" });
  assert.equal(recordedHome(panda(seen, fact("local.returned_to_sichuan_2025", { from: "Beijing Zoo" })), PLACES, "en"), null);
  assert.equal(recordedHome(panda(seen, fact("local.returned_2024", { from: "Beijing Zoo", date: "2024-05-01" })), PLACES, "en").slug, "beijing-zoo");
  const park = fact("local.current_location_2025_08_17", { facility: "Suzhou Taihu National Wetland Park Giant Panda Science Museum" });
  assert.equal(recordedHome(panda(park, fact("local.returned_to_sichuan_2025", { from: "Suzhou Taihu National Wetland Park", to_region: "Sichuan" })), PLACES, "zh"), null);
  assert.equal(recordedHome(panda(seen, fact("local.departed_beijing_zoo_2015", { from: "Beijing Zoo" })), PLACES, "en").slug, "beijing-zoo");
  const moved = recordedHome(panda(seen, fact("local.moved_to_chengdu", { to: "Chengdu Research Base", date: "2025-11-06" }, "provisional")), PLACES, "en");
  assert.deepEqual([moved.slug, moved.seenOn, moved.doubt], ["chengdu-research-base", "2025-11-06", "provisional"]);
  assert.equal(recordedHome(panda(seen, fact("local.moved_to_chengdu", { to: "Chengdu Research Base", date: "2020-11-06" })), PLACES, "en").slug, "beijing-zoo");
});

test("an unchecked hint is no record, and a dispute marks the rest", () => {
  assert.equal(recordedHome(panda(fact("local.current_location_lead_2026_08_28", { facility: "Beijing Zoo" })), PLACES, "zh"), null);
  const home = recordedHome(panda(
    fact("local.current_location", { facility: "Beijing Zoo" }),
    fact("local.observed_location", null, "disputed"),
  ), PLACES, "zh");
  assert.equal(home.doubt, "disputed");
});

test("the next birthday comes first, and pandas without one stay behind", () => {
  const face = (id, birthDate) => ({ id, slug: id, name: id, photo: null, focus: null, birthDate });
  const sorted = byNextBirthday([face("none", null), face("late", "2020-12-24"), face("today", "2019-12-25"), face("soon", "2021-01-02")], Date.UTC(2026, 11, 25));
  assert.deepEqual(sorted.map(({ id, days }) => [id, days]), [["today", 0], ["soon", 8], ["late", 364], ["none", null]]);
});

test("recent visits kept by earlier versions of the site can still be read", () => {
  assert.deepEqual(parseRecentPandas(JSON.stringify({ version: 1, saved: [], recent: [{ id: "a", at: "x" }, { id: 4 }, null, { id: "b" }] })), ["a", "b"]);
  for (const raw of [null, "", "{", "[]", '{"recent":3}']) assert.deepEqual(parseRecentPandas(raw), []);
});
