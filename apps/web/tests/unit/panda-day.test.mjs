import assert from "node:assert/strict";
import test from "node:test";

import {
  dayOfLife,
  daysUntilBirthday,
  fullDate,
  likelyActivity,
  localDay,
  localTime,
  placeTimeZone,
} from "../../lib/my-panda/panda-day.ts";

test("a place's zone comes from its country, and from its longitude in the United States", () => {
  assert.equal(placeTimeZone("CN", 104.1), "Asia/Shanghai");
  assert.equal(placeTimeZone("US", -77.05), "America/New_York");
  assert.equal(placeTimeZone("US", -90), "America/Chicago");
  assert.equal(placeTimeZone("US", -117.15), "America/Los_Angeles");
  assert.equal(placeTimeZone("US", null), null);
  assert.equal(placeTimeZone("ZZ", 0), null);
  assert.equal(placeTimeZone(null, 104), null);
});

test("time and date are the panda's own, not the visitor's", () => {
  const now = new Date("2026-12-24T17:30:00Z");
  assert.equal(localTime(now, "Asia/Shanghai"), "01:30");
  assert.equal(localDay(now, "Asia/Shanghai"), Date.UTC(2026, 11, 25));
  assert.equal(localDay(now, "America/New_York"), Date.UTC(2026, 11, 24));
});

test("the day of birth is day 1", () => {
  assert.equal(dayOfLife("2020-07-20", Date.UTC(2020, 6, 20)), 1);
  assert.equal(dayOfLife("2020-07-20", Date.UTC(2021, 6, 20)), 366);
});

test("a birthday counts down to zero and then to next year", () => {
  assert.equal(daysUntilBirthday("2015-07-04", Date.UTC(2026, 6, 3)), 1);
  assert.equal(daysUntilBirthday("2015-07-04", Date.UTC(2026, 6, 4)), 0);
  assert.equal(daysUntilBirthday("2015-07-04", Date.UTC(2026, 6, 5)), 364);
});

test("a 29 February birthday falls on the 28th in other years", () => {
  assert.equal(daysUntilBirthday("2016-02-29", Date.UTC(2027, 1, 27)), 1);
  assert.equal(daysUntilBirthday("2016-02-29", Date.UTC(2027, 1, 28)), 0);
  assert.equal(daysUntilBirthday("2016-02-29", Date.UTC(2028, 1, 28)), 1);
  assert.equal(daysUntilBirthday("2016-02-29", Date.UTC(2027, 2, 1)), 365);
});

test("the day splits into feeding, rest and play", () => {
  assert.deepEqual(
    ["01:59", "02:00", "07:00", "10:30", "11:00", "12:00", "14:30", "21:00"].map(likelyActivity),
    ["resting", "eating", "resting", "playing", "eating", "resting", "eating", "resting"],
  );
});

test("only a full date counts days", () => {
  assert.equal(fullDate("2020-07-20"), "2020-07-20");
  assert.equal(fullDate("2020-07"), null);
  assert.equal(fullDate(null), null);
});
