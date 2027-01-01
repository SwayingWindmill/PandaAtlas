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

const { buildPandaProfile, namedRelatives, withOwnRecord } = await import("@zhipanda/my-panda");
const { yearsOld } = await import("@zhipanda/my-panda");

const fact = (fieldKey, value, status = "confirmed") => ({ fieldKey, value, status, lastVerifiedOn: "2026-08-01", conclusionVersion: 1 });
const panda = (slug, zh, en, facts = []) => ({
  pandaId: `id-${slug}`,
  canonicalSlug: slug,
  legacySlugs: [],
  names: [
    { languageTag: "zh-Hans", nameKind: "official", value: zh, isPrimary: true },
    { languageTag: "en", nameKind: "official_romanization", value: en, isPrimary: true },
  ],
  facts,
});
const place = (slug, nameZh, nameEn, extra = {}) => ({ placeId: slug, slug, placeType: "facility", nameZh, nameEn, countryCode: "CN", ...extra });
const PLACES = [
  place("chengdu", "成都大熊猫繁育研究基地", "Chengdu Research Base of Giant Panda Breeding"),
  place("valley", "熊猫谷", "Chengdu Research Base Dujiangyan Field Research Center (Panda Valley)"),
  place("atlanta", "亚特兰大动物园", "Zoo Atlanta", { countryCode: "US", longitude: -84.4 }),
  place("china", undefined, "China", { placeType: "coarse_location" }),
];
const stay = (placeId, startOn, endOn, extra = {}) => ({
  residencyId: `${placeId}-${startOn}`, pandaId: "id-me", placeId, residencyType: "primary",
  startPrecision: startOn ? "day" : "unknown", ...(startOn ? { startOn } : {}), ...(endOn ? { endOn, endPrecision: "day" } : {}),
  status: "confirmed", sourceIds: [], ...extra,
});
const event = (eventType, occurredOn, extra = {}) => ({
  eventId: `${eventType}-${occurredOn}`, eventType, eventStatus: "completed", occurredOn, occurredPrecision: "day", participantIds: ["id-me"], sourceIds: [], ...extra,
});
function build({ facts = [], names = [], locale = "zh", lineage = [], named = [], relatives = [], ...detail } = {}) {
  const me = panda("me", "我", "Wo", facts);
  me.names.push(...names);
  return buildPandaProfile({
    detail: { release: {}, panda: me, relatives, lineage: [], residencies: [], events: [], media: [], evidence: [], ...detail },
    places: PLACES, lineage, named, relativePhotos: new Map(), photoUrl: (media) => media.objectKey, locale,
  });
}
const steps = (profile) => profile.life.map(({ kind, date, place: at, current }) => [kind, date, at?.name ?? null, current]);

test("a home whose first day is not known is still where the panda lives", () => {
  const profile = build({ facts: [fact("life_status", "alive"), fact("birth_date", "2022-06-16")], residencies: [stay("chengdu")] });
  assert.equal(profile.home.name, "成都大熊猫繁育研究基地");
  assert.equal(profile.home.timeZone, "Asia/Shanghai");
  assert.deepEqual(steps(profile), [["birth", "2022-06-16", null, false], ["lives", null, "成都大熊猫繁育研究基地", true]]);
});

test("a home known only by its country is named in both languages", () => {
  const input = { facts: [fact("life_status", "alive")], residencies: [stay("china", "2023-11-08")] };
  const { name, countryOnly, timeZone, slug } = build(input).home;
  assert.deepEqual({ name, countryOnly, timeZone, slug }, { name: "中国", countryOnly: true, timeZone: null, slug: null });
  assert.equal(build({ ...input, locale: "en" }).home.name, "China");
});

test("a move is told once, by the home it leads to", () => {
  const profile = build({
    facts: [fact("life_status", "alive"), fact("birth_date", "1997-09-09"), fact("birthplace", "Chengdu Research Base")],
    residencies: [stay("atlanta", "1999-11-05", "2024-10-12"), stay("chengdu", "2024-10-13")],
    events: [
      event("arrival", "1999-11-05", { toPlaceId: "atlanta" }),
      // The journey starts a day before the new home does.
      event("transfer", "2024-10-12", { toPlaceId: "chengdu" }),
      event("transfer", "2020-01-01", { toPlaceId: "china", eventStatus: "announced" }),
      event("naming", "1997-12-01"),
    ],
  });
  assert.deepEqual(steps(profile), [
    ["birth", "1997-09-09", "成都大熊猫繁育研究基地", false],
    ["naming", "1997-12-01", null, false],
    ["moved", "1999-11-05", "亚特兰大动物园", false],
    ["moved", "2024-10-13", "成都大熊猫繁育研究基地", true],
  ]);
});

test("the written birthplace wins over the place in the birth event", () => {
  const facts = [fact("life_status", "alive"), fact("birth_date", "2021-08-04")];
  const events = [event("birth", "2021-08-04", { toPlaceId: "atlanta" })];
  const born = (input) => build({ events, ...input }).life[0].place?.name ?? null;
  const written = fact("birthplace", "China Conservation and Research Center for the Giant Panda, Sichuan");
  assert.equal(born({ facts }), "亚特兰大动物园");
  assert.equal(born({ facts: [...facts, written] }), null);
  assert.equal(born({ facts: [...facts, written], locale: "en" }), "China Conservation and Research Center for the Giant Panda, Sichuan");
  assert.equal(born({ facts: [...facts, fact("birthplace", "Chengdu Research Base of Giant Panda Breeding, Chengdu, Sichuan, China")] }), "成都大熊猫繁育研究基地");
});

test("the birth of a cub is not the birth of its mother", () => {
  assert.deepEqual(build({ facts: [fact("life_status", "alive")], events: [event("birth", "2013-07-15", { participantIds: ["id-cub", "id-me"] })] }).life, []);
});

test("a stay that starts where the panda already was is not a move", () => {
  const profile = build({
    facts: [fact("life_status", "alive"), fact("birth_date", "2017-07-15"), fact("birthplace", "Chengdu Research Base")],
    residencies: [stay("chengdu", "2024-04-01")],
  });
  assert.deepEqual(steps(profile), [["birth", "2017-07-15", "成都大熊猫繁育研究基地", true]]);
});

test("a panda known to be alive has no last day, and a status in doubt says so", () => {
  const twin = build({ facts: [fact("local.life_status", "alive"), fact("birth_date", "2006-09-05"), fact("death_date", "2006-09-07")] });
  assert.equal(twin.status, "alive");
  assert.equal(twin.deathDate, null);
  assert.deepEqual(twin.life.map((moment) => moment.kind), ["birth"]);

  const doubt = (...facts) => build({ facts }).statusDoubt;
  assert.equal(doubt(fact("life_status", "alive", "provisional")), "provisional");
  assert.equal(doubt(fact("life_status", "deceased", "provisional")), "provisional");
  assert.equal(doubt(fact("life_status", "deceased", "provisional"), fact("death_date", "2025-01-25")), null);
  // The panda's own record settles it, but only when it says the same.
  assert.equal(doubt(fact("life_status", "alive", "provisional"), fact("local.life_status", "alive")), null);
  assert.equal(doubt(fact("life_status", "alive", "provisional"), fact("local.life_status", "deceased")), "provisional");
});

test("the last known home stays when nobody knows whether the panda is alive", () => {
  assert.equal(build({ residencies: [stay("chengdu", "2024-10-13")] }).home.name, "成都大熊猫繁育研究基地");
});

test("internal notes are not listed as sources", () => {
  const source = (sourceId, url) => ({ sourceId, publisher: "p", title: "t", url });
  const profile = build({ evidence: [source("a", "https://example.org/a"), source("b", "local://src-b")] });
  assert.deepEqual(profile.sources.map((item) => item.id), ["a"]);
});

test("a deceased panda has a last day and no home today", () => {
  const profile = build({
    facts: [fact("life_status", "deceased"), fact("birth_date", "1992-09-14"), fact("death_date", "2025-01-25")],
    residencies: [stay("atlanta", "2000-01-01", "2025-01-25")],
  });
  assert.equal(profile.home, null);
  assert.deepEqual(profile.life.map((moment) => moment.kind), ["birth", "moved", "death"]);
});

test("the panda's own record fills a missing field only when it is settled, except the sex, which keeps its mark", () => {
  const own = withOwnRecord(panda("me", "我", "Wo", [
    fact("local.life_status", "alive", "provisional"), fact("local.birth_date", "2016-07-26"), fact("local.sex", "male", "provisional"),
  ]));
  assert.deepEqual(own.facts.filter((item) => !item.fieldKey.startsWith("local.")).map((item) => [item.fieldKey, item.value]), [["life_status", "alive"], ["sex", "male"], ["birth_date", "2016-07-26"]]);
  const profile = build({ facts: [fact("sex", "female"), fact("local.sex", "male")] });
  assert.equal(profile.sex, "female");
  assert.equal(profile.sexDoubt, null);
  assert.equal(build({ facts: [fact("local.sex", "male", "provisional")] }).sexDoubt, "provisional");
});

test("what a record says before it is settled is shown with its mark, a death above all", () => {
  const died = build({ facts: [fact("local.life_status", "deceased", "provisional"), fact("birth_date", "2002-08-23"), fact("local.death_date", "2012-08-30", "provisional")] });
  assert.deepEqual([died.status, died.statusDoubt, died.deathDate], ["deceased", "provisional", "2012-08-30"]);
  assert.equal(died.life.at(-1).doubt, "provisional");
  const cub = build({ facts: [fact("local.life_status", "alive"), fact("local.birth_date", "2023-07-31", "provisional")] });
  assert.deepEqual([cub.birthDate, cub.birthDoubt, cub.life[0].doubt], ["2023-07-31", "provisional", "provisional"]);
  assert.equal(build({ facts: [fact("birth_date", "2023-07-31"), fact("local.birth_date", "2023-07-31", "provisional")] }).birthDoubt, null);
});

test("reads the day a panda died in any of the ways it is written, the settled one first", () => {
  const diedOn = (...facts) => {
    const { deathDate, statusDoubt } = build({ facts: [fact("local.life_status", "deceased"), ...facts] });
    return [deathDate, statusDoubt];
  };
  assert.deepEqual(diedOn(fact("local.death_datetime", "2020-08-27T10:00:00+08:00")), ["2020-08-27", null]);
  assert.deepEqual(diedOn(fact("local.death_date", "2016-12-28", "provisional"), fact("local.death_datetime", { date: "2016-12-28", time: "04:50" })), ["2016-12-28", null]);
  assert.deepEqual(diedOn(fact("local.death_date", { date: "2022-07-12", cause: "?" }, "provisional")), ["2022-07-12", null]);
  assert.deepEqual(diedOn(fact("local.death_date", "2020")), [null, null]);
});

test("finds the parents and the twin a record names, in any of the ways it is written", () => {
  const read = (...facts) => namedRelatives(panda("me", "我", "Wo", facts)).map(({ relation, reference, doubt }) => [relation, reference, doubt]);
  assert.deepEqual(read(fact("local.parents", { father_id: "le-bao", mother_id: "ai-bao" })), [["father", "le-bao", null], ["mother", "ai-bao", null]]);
  assert.deepEqual(read(fact("local.mother", "lou-sheng-qinling")), [["mother", "lou-sheng-qinling", null]]);
  assert.deepEqual(read(
    fact("local.mother", { name: "Zhang Ka / 张卡" }),
    fact("local.mother_subject_resolution", { name: "Zhang Ka / 张卡", subject_id: "zhang-ka" }, "provisional"),
    fact("local.twin", { subject_id: "yu-bao" }),
  ), [["mother", "zhang-ka", "provisional"], ["twin", "yu-bao", null]]);
  assert.deepEqual(read(fact("local.mother", "lou-sheng-qinling"), { ...fact("local.parentage_assertion_status_override", null), status: "disputed" }), [["mother", "lou-sheng-qinling", "disputed"]]);
  assert.deepEqual(read(fact("local.parents", { father: "not established in reviewed source" })), []);
});

test("names each relative by its place in the family, and a published parent wins over the record", () => {
  const link = (childId, parentId, parentRole) => ({ assertionId: `${childId}-${parentId}`, childId, parentId, parentRole, sourceIds: [] });
  const born = (slug, date, sex) => panda(slug, slug, slug, [fact("birth_date", date), fact("sex", sex)]);
  const profile = build({
    facts: [fact("birth_date", "2020-07-20")],
    relatives: [born("ma", "2013-07-13", "female"), born("gran", "2000-01-01", "female"), born("jie", "2018-01-01", "female"), born("di", "2023-07-07", "male"), born("er", "2025-01-01", "male")],
    lineage: [
      link("id-me", "id-ma", "mother"), link("id-ma", "id-gran", "mother"), link("id-jie", "id-ma", "mother"), link("id-di", "id-ma", "mother"), link("id-er", "id-me", "mother"),
    ],
    named: [
      { reference: "other", relation: "mother", doubt: "provisional", panda: panda("other", "other", "other") },
      { reference: "pa", relation: "father", doubt: "provisional", panda: panda("pa", "pa", "pa") },
    ],
  });
  assert.deepEqual(profile.relatives.map(({ slug, relation, doubt }) => [slug, relation, doubt]), [
    ["pa", "father", "provisional"], ["ma", "mother", null], ["jie", "elder-sister", null], ["di", "younger-brother", null], ["er", "son", null], ["gran", "mothers-mother", null],
  ]);
  assert.equal(profile.inFamilyTree, true);
});

test("each language reads its own half of names, nicknames and meanings", () => {
  const input = {
    names: [{ languageTag: "zh-Hans", nameKind: "alias", value: "Wo / 我", isPrimary: false }, { languageTag: "zh-Hans", nameKind: "alias", value: "Zi Yu / 子羽", isPrimary: false },
      { languageTag: "zh-Hans", nameKind: "alias", value: "娅娅 lineage)", isPrimary: false }, { languageTag: "en", nameKind: "alias", value: "jia-jia-hk-2024", isPrimary: false },
      { languageTag: "zh-Hans", nameKind: "nickname", value: "三太子", isPrimary: false }],
    facts: [fact("local.documented_nicknames", ["San Yan Mao / 三眼猫"]), fact("local.name_meaning", { name: "Meng Meng", meaning_en: "sweet dream", meaning_zh: "甜梦" })],
  };
  assert.deepEqual(build(input).nicknames, ["三太子", "子羽", "三眼猫"]);
  assert.equal(build(input).nameMeaning.text, "甜梦");
  assert.deepEqual(build({ ...input, locale: "en" }).nicknames, ["San Yan Mao"]);
  assert.equal(build({ facts: [fact("local.name_meaning", "Little Miracle")] }).nameMeaning, null);
});

test("birth details come from every way they are written", () => {
  assert.deepEqual(build({ facts: [fact("local.birth_datetime", "1999-08-21T11:40:00-07:00"), fact("local.birth_weight_g", 153, "provisional")] }).birth,
    { time: "11:40", weightGrams: 153, lengthCm: null, approximate: false, doubt: "provisional" });
  assert.deepEqual(build({ facts: [fact("local.birth_size", { weight_g_approx: 100, length_cm_approx: 10 })] }).birth,
    { time: null, weightGrams: 100, lengthCm: 10, approximate: true, doubt: null });
  assert.equal(build().birth, null);
});

test("counts full years, with 29 February kept on the 28th", () => {
  const on = (day) => Date.parse(`${day}T00:00:00Z`);
  assert.equal(yearsOld("2020-07-20", on("2026-07-19")), 5);
  assert.equal(yearsOld("2020-07-20", on("2026-07-20")), 6);
  assert.equal(yearsOld("2020-02-29", on("2025-02-28")), 5);
});
