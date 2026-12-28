import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";

import { FEEDS, isOn, minuteIn, PAIRS, spansOf } from "../../features/live/feeds.ts";
import { HEROES } from "../../features/portraits/heroes.ts";

const BEIJING = "Asia/Shanghai";
const feed = (key) => FEEDS.find((item) => item.key === key);

test("the hours of a camera follow the clock of the zoo, summer time included", () => {
  assert.deepEqual(spansOf(feed("chengdu"), new Date(), BEIJING), [[0, 1440]]);
  assert.deepEqual(spansOf(feed("washington"), new Date("2026-12-28T09:00:00Z"), BEIJING), [[1200, 1440], [0, 480]]);
  assert.deepEqual(spansOf(feed("washington"), new Date("2026-07-01T09:00:00Z"), BEIJING), [[1140, 1440], [0, 420]]);
  assert.deepEqual(spansOf(feed("atlanta"), new Date("2026-12-28T09:00:00Z"), "America/New_York"), [[540, 960]]);
});

test("a span that ends at midnight stays one", () => {
  assert.deepEqual(spansOf({ ...feed("washington"), airing: { from: "07:00", to: "11:00" } }, new Date("2026-12-28T09:00:00Z"), BEIJING), [[1200, 1440]]);
});

test("San Diego is on from sunrise to sunset", () => {
  // The sun is up there from 6:50 to 16:50 at the end of December, and from 5:45 to 20:00 at the end of June.
  const [[winterFrom, winterTo]] = spansOf(feed("san-diego"), new Date("2026-12-28T20:00:00Z"), "America/Los_Angeles");
  assert.ok(Math.abs(winterFrom - 410) <= 30 && Math.abs(winterTo - 1010) <= 30, `${winterFrom} ${winterTo}`);
  const [[summerFrom, summerTo]] = spansOf(feed("san-diego"), new Date("2026-06-28T20:00:00Z"), "America/Los_Angeles");
  assert.ok(Math.abs(summerFrom - 345) <= 30 && Math.abs(summerTo - 1200) <= 30, `${summerFrom} ${summerTo}`);
});

test("whether it is on right now does not depend on where the visitor is", () => {
  const now = new Date("2026-12-28T15:30:00Z");
  for (const zone of [BEIJING, "Europe/London", "America/Los_Angeles", "Asia/Kolkata"]) {
    assert.deepEqual(FEEDS.map((item) => isOn(spansOf(item, now, zone), minuteIn(now, zone))), [true, true, true, true, true], zone);
  }
  assert.equal(minuteIn(now, BEIJING), 23 * 60 + 30);
});

test("every camera has a photo to open the page with", () => {
  for (const { face } of FEEDS) assert.ok(face in HEROES, face);
});

test("the photos of the pairs are there", () => {
  for (const { slug } of PAIRS.flatMap((pair) => pair.pandas)) assert.ok(existsSync(new URL(`../../public/live/${slug}.webp`, import.meta.url)), slug);
});
