import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { heroAmong, HEROES } from "../../features/portraits/heroes.ts";
import { largePhotoAmong } from "../../features/portraits/large-photo.ts";

const inApp = readFileSync(new URL("../../../mobile/src/features/portraits/heroes.ts", import.meta.url), "utf8");

test("every photo that opens a page is there, and says the same as in the app", () => {
  for (const [slug, { ground, by }] of Object.entries(HEROES)) {
    for (const file of [`${slug}.webp`, `${slug}-front.webp`]) assert.ok(existsSync(new URL(`../../public/heroes/${file}`, import.meta.url)), file);
    const start = inApp.indexOf(`"${slug}": {`);
    assert.notEqual(start, -1, slug);
    const entry = inApp.slice(start, inApp.indexOf("\n  },", start));
    assert.ok(entry.includes(`ground: "${ground}"`) && entry.includes(`by: "${by}"`), slug);
  }
});

test("the best known one opens the page of a place", () => {
  assert.equal(heroAmong(["huanlili", "he-hua-chengdu"]), "he-hua-chengdu");
  assert.equal(heroAmong(["nobody", "huanlili"]), "huanlili");
  assert.equal(heroAmong(["nobody"]), null);
});

test("a photo that is small, stamped or from Pandapia is not shown large", () => {
  const face = (slug, key, credit = "somebody") => ({ slug, photo: `https://media.example/panda/${key}.webp`, focus: null, credit });
  const sharp = face("nobody", "07e863d9ea");
  const small = face("nobody", "009e0e63fd");
  const stamped = face("nobody", "45b2d59f52");
  const pandapia = face("nobody", "07e863d9ea", "Pandapia");
  assert.equal(largePhotoAmong([undefined, small, stamped, pandapia, sharp], "zh").photo, sharp.photo);
  assert.equal(largePhotoAmong([small, stamped, pandapia, { ...sharp, photo: null }], "zh"), null);
  // Not one of the looked at yet.
  assert.equal(largePhotoAmong([face("nobody", "ffffffffff")], "zh").credit, "somebody");
  const atlanta = largePhotoAmong([face("fu-shuang-atlanta", "73e3e5b4c3"), sharp], "zh");
  assert.deepEqual([atlanta.photo, atlanta.credit], ["/heroes/fu-shuang-atlanta.webp", "AP"]);
});
