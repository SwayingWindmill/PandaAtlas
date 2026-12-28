import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { heroAmong, HEROES } from "../../features/portraits/heroes.ts";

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
