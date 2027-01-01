import assert from "node:assert/strict";
import { test } from "node:test";

import { namesToFindBy, PandaFinder } from "@zhipanda/my-panda/find";
import { portraitFocus } from "@zhipanda/my-panda/photos";

const NEW_YEAR = Date.UTC(2027, 0, 1);
const named = (value, languageTag, nameKind = "official", isPrimary = nameKind === "official") => ({ value, languageTag, nameKind, isPrimary });
const panda = (slug, name, latin, more = {}) => ({ slug, name, latin, nicknames: [], also: [], born: null, home: null, known: 0, ...more });

const pandas = [
  panda("he-hua", "和花", "He Hua", { nicknames: ["花花", "果赖"], born: "2020-07-04", home: "chengdu", known: 9 }),
  panda("hua-hua-1983", "花花", "Hua Hua"),
  panda("meng-lan", "萌兰", "Meng Lan", { nicknames: ["三太子", "西直门三太子"], born: "2015-07-04", home: "beijing", known: 8 }),
  panda("ai-bao", "爱宝", "Ai Bao", { home: "everland", known: 5, also: ["阿依宝"] }),
  panda("fu-bao", "福宝", "Fu Bao", { born: "2020-07-20", known: 9 }),
  panda("new-year", "元元", "Yuan Yuan", { born: "2009-01-01" }),
];
const places = [
  { slug: "beijing", name: "北京动物园", names: ["北京", "Beijing Zoo"] },
  { slug: "everland", name: "爱宝乐园", names: ["龙仁", "Everland"] },
  { slug: "chengdu", name: "成都基地", names: ["成都", "Chengdu Panda Base"] },
];
const finder = new PandaFinder(pandas, places);
const found = (query) => finder.find(query, NEW_YEAR).map((hit) => (hit.kind === "panda" ? `${hit.panda.slug}:${hit.by}` : `@${hit.place.slug}`));

test("a name and a nickname are found, the exact name first", () => {
  assert.deepEqual(found("花花"), ["he-hua:nickname", "hua-hua-1983:name"]);
  assert.equal(finder.find("太子", NEW_YEAR)[0].word, "三太子");
  assert.deepEqual(found("阿依宝"), ["ai-bao:also"]);
  assert.deepEqual(found("fu-BAO"), ["fu-bao:latin"]);
  assert.deepEqual(found(" "), []);
});

test("initials have to be all there, and one letter finds nobody", () => {
  assert.deepEqual(found("hh"), ["he-hua:latin", "hua-hua-1983:latin"]);
  assert.deepEqual(found("h"), []);
});

test("a day, a month, a year and today find birthdays", () => {
  for (const query of ["7月4日", "7-4", "0704", "July 4", "4 jul"]) assert.deepEqual(found(query), ["he-hua:born", "meng-lan:born"], query);
  assert.deepEqual(found("7月").sort(), ["fu-bao:born", "he-hua:born", "meng-lan:born"]);
  assert.deepEqual(found("2020年"), ["he-hua:born", "fu-bao:born"]);
  assert.deepEqual(found("今天"), ["new-year:born"]);
  for (const query of ["2020年7月4日", "2020年7月4日出生", "2020-07-04", "20200704", "July 4, 2020", "4 July 2020", "２０２０年７月４日"]) assert.deepEqual(found(query), ["he-hua:born"], query);
  for (const query of ["2020年7月", "2020-7", "July 2020"]) assert.deepEqual(found(query), ["he-hua:born", "fu-bao:born"], query);
  assert.deepEqual(found("７月４日"), found("7月4日"));
  for (const query of ["13月45日", "2031年", "may be"]) assert.deepEqual(found(query), [], query);
});

test("a place comes with those who live there; a panda of that name stands before it", () => {
  assert.deepEqual(found("北京"), ["@beijing", "meng-lan:home"]);
  assert.deepEqual(finder.find("北京", NEW_YEAR)[0].residents.map(({ slug }) => slug), ["meng-lan"]);
  assert.deepEqual(found("爱宝"), ["ai-bao:name", "@everland"]);
  assert.deepEqual(found("zoo"), []);
});

test("a name nobody has leads to those that look or sound like it", () => {
  assert.deepEqual(found("福大"), []);
  assert.deepEqual(finder.near("福大").map(({ slug }) => slug), ["fu-bao"]);
  assert.equal(finder.near("menglam")[0].slug, "meng-lan");
  assert.deepEqual(finder.near("zzzz"), []);
});

test("nicknames of any length count, page addresses and remarks do not", () => {
  const record = { names: [
    named("萌兰", "zh-Hans"),
    named("Meng Lan", "en"),
    named("西直门三太子", "zh-Hans", "nickname"),
    named("Third Prince", "en", "nickname"),
    named("Meng Lan / 萌兰", "zh-Hans", "alias"),
    named("meng-lan-beijing", "en", "alias"),
    named("萌蘭", "zh-Hant", "alias"),
  ] };
  assert.deepEqual(namesToFindBy(record, "萌兰", "zh"), { latin: "Meng Lan", nicknames: ["西直门三太子", "Third Prince"], also: ["萌蘭"] });
  assert.deepEqual(namesToFindBy(record, "Meng Lan", "en").nicknames, ["Third Prince", "西直门三太子"]);
});

test("a photo nobody has looked at is not shown large", () => {
  assert.equal(portraitFocus("nobody", "https://example.test/0000000000ab.webp", 1), null);
});
