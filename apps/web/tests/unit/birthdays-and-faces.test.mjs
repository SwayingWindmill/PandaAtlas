import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import test from "node:test";

// The features import each other by "@/"; the public data loader needs a server and is not under test.
module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/features/public-content/public-v2") return { url: "test-stub:public-v2", shortCircuit: true };
    if (!specifier.startsWith("@/")) return nextResolve(specifier.startsWith("./") && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
    const url = new URL(`../../${specifier.slice(2)}.ts`, import.meta.url);
    assert.ok(fs.existsSync(url), specifier);
    return { url: url.href, shortCircuit: true };
  },
  load(url, context, nextLoad) {
    if (url !== "test-stub:public-v2") return nextLoad(url, context);
    return {
      format: "module",
      source: "export const pandaCoverMedia = (asset, alt) => ({ src: asset.url, alt, credit: asset.credit, rights: null });",
      shortCircuit: true,
    };
  },
});

const {
  birthdaysByDay, closestBirthday, daysApart, daysInMonth, followingBirthday, monthCount, parseDayKey, ringMarks, upcomingBirthdays,
} = await import("../../features/birthdays/birthdays.ts");
const { fitText } = await import("../../features/birthdays/share-image.ts");
const { dueFaces, parseFaceMemory, rememberAnswer } = await import("../../features/games/face-memory.ts");
const { buildHomeViewModel } = await import("../../features/home/home-view-model.ts");

const panda = (slug, birth_date, status = "alive") => ({ slug, name_zh: slug, name_en: null, birth_date, status });
const birthdays = birthdaysByDay([
  panda("winter", "2010-12-30"),
  panda("leap", "2012-02-29"),
  panda("summer", "2015-07-04"),
  panda("summer-gone", "1990-07-04", "deceased"),
  panda("gone", "1999-01-02", "deceased"),
  panda("month-only", "2015-07"),
  panda("undated", null),
], "zh");

test("only a full birth date puts a panda on the year", () => {
  assert.deepEqual(Object.keys(birthdays).sort(), ["01-02", "02-29", "07-04", "12-30"]);
  assert.equal(monthCount(birthdays, 7), 2);
  assert.equal(monthCount(birthdays, 8), 0);
});

test("a day in the address is only taken when it exists", () => {
  assert.deepEqual(parseDayKey("02-29"), { month: 2, day: 29 });
  for (const key of ["", "02-30", "13-01", "00-10", "7-4", "07-04x"]) assert.equal(parseDayKey(key), null, key);
  assert.equal(daysInMonth(2), 29);
});

test("the closest and the following birthday go round the turn of the year", () => {
  assert.equal(daysApart("12-31", "01-02"), 2);
  assert.equal(closestBirthday(birthdays, "12-31"), "12-30");
  assert.equal(closestBirthday(birthdays, "01-05"), "01-02");
  assert.equal(followingBirthday(birthdays, "12-30"), "01-02");
  assert.equal(closestBirthday({}, "01-05"), null);
});

test("upcoming birthdays leave out the deceased and count the age reached that day", () => {
  const upcoming = upcomingBirthdays(birthdays, Date.UTC(2026, 11, 25), 3);
  assert.deepEqual(upcoming.map(({ key, daysLeft, pandas }) => [key, daysLeft, pandas.map((item) => [item.slug, item.turning])]), [
    ["12-30", 5, [["winter", 16]]],
    // 2027 has no 29 February, so the day is kept on the 28th.
    ["02-29", 65, [["leap", 15]]],
    ["07-04", 191, [["summer", 12]]],
  ]);
});

test("a crowded day stays inside the ring", () => {
  for (const count of [1, 12, 16, 40]) {
    const numbers = ringMarks("07-04", count).match(/-?\d+\.\d/g).map(Number);
    assert.equal(numbers.length, count * 4);
    for (let index = 0; index < numbers.length; index += 2) assert.ok(Math.hypot(numbers[index], numbers[index + 1]) <= 341, String(count));
  }
});

test("a long text on the shared picture gets smaller instead of reaching the logo", () => {
  const measure = (text) => text.length * 0.6;
  const short = fitText(measure, "I share my birthday with Xi Lun", "en");
  assert.deepEqual([short.size, short.lines.length], [68, 2]);
  const text = "I share my birthday with Alexandria the First, Bartholomew, Constantinople, and 1 more panda";
  const long = fitText(measure, text, "en");
  assert.ok(long.size < 68 && long.lines.length <= 3, JSON.stringify(long));
  assert.equal(long.lines.join(""), text);
  const lonely = fitText((line) => line.length, "熊".repeat(14), "zh");
  assert.ok(lonely.size < 68 && lonely.lines.at(-1).length > 1, JSON.stringify(lonely));
  for (const line of long.lines) assert.ok(measure(line.trimEnd()) * long.size <= 920, line);
});

const today = Date.UTC(2026, 11, 25);
const question = (questionId) => ({ questionId, imageUrl: "/a.png", difficulty: "easy", options: [{ pandaId: "a", name: "甲" }, { pandaId: "b", name: "乙" }] });
const answer = (memory, id, correct, day = today) => rememberAnswer(memory, { question: question(id), locale: "zh", pandaId: `panda-${id}`, correct, today: day });

test("a missed face comes back the next day, until it is named right", () => {
  let memory = answer({ known: [], missed: [] }, "1", false);
  assert.deepEqual(dueFaces(memory, "zh", today), []);
  assert.deepEqual(dueFaces(memory, "zh", today + 86_400_000).map((item) => item.questionId), ["1"]);
  assert.deepEqual(dueFaces(memory, "en", today + 86_400_000), []);
  memory = answer(memory, "1", true, today + 86_400_000);
  assert.deepEqual(memory, { known: ["panda-1"], missed: [] });
});

test("a panda is known once, and no longer after a miss", () => {
  let memory = answer(answer({ known: [], missed: [] }, "1", true), "1", true);
  assert.deepEqual(memory.known, ["panda-1"]);
  memory = answer(memory, "1", false);
  assert.deepEqual(memory.known, []);
  assert.equal(memory.missed.length, 1);
});

test("a damaged memory starts over instead of breaking the page", () => {
  for (const raw of [null, "{broken", "null", "3", '{"known":3,"missed":{}}']) assert.deepEqual(parseFaceMemory(raw), { known: [], missed: [] }, String(raw));
  const kept = answer({ known: [], missed: [] }, "1", false);
  assert.deepEqual(parseFaceMemory(JSON.stringify({ known: ["a", 4], missed: [...kept.missed, { due: 1 }, null] })), { known: ["a"], missed: kept.missed });
});

test("a photo from Pandapia never stands in for a home page pick", () => {
  const facility = { id: "zoo", canonical_slug: "zoo", facility_type: "zoo", country_code: "CN", longitude: 104, names: [{ language: "zh-Hans", value: "动物园" }] };
  const resident = (id) => ({ ...panda(id, "2015-07-04"), id, current_place: { facility_id: "zoo" } });
  const model = buildHomeViewModel(
    { pandas: [resident("borrowed"), resident("free")], facilities: [facility] },
    new Map([["borrowed", { url: "/borrowed.webp", credit: "Pandapia / someone" }], ["free", { url: "/free.webp", credit: "A photographer" }]]),
    "zh",
    new Date("2026-12-25T04:00:00Z"),
  );
  assert.deepEqual(model.picks.map((pick) => pick.slug), ["free"]);
});
