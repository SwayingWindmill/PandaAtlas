import assert from "node:assert/strict";
import test from "node:test";

import { doorAt, seasonOn, weekdayOf } from "../../features/visits/opening-hours.ts";

const day = (text) => Date.parse(`${text}T00:00:00Z`);
const hours = {
  seasons: [
    { from: "03-01", to: "10-31", open: "07:30", lastEntry: "17:00", close: "18:00" },
    { from: "11-01", to: "02-29", open: "08:00", lastEntry: "16:30", close: "17:30" },
  ],
  closedOn: ["12-25", "2027-02-05"],
};

test("the season of a day also spans the new year", () => {
  assert.equal(seasonOn(hours, day("2026-10-31")).open, "07:30");
  for (const on of ["2026-11-01", "2026-12-31", "2027-01-01", "2028-02-29"]) assert.equal(seasonOn(hours, day(on)).open, "08:00", on);
  assert.equal(seasonOn({ seasons: [hours.seasons[0]] }, day("2026-12-01")), null);
});

test("the door tells what a visitor can still do today", () => {
  const today = day("2026-12-28");
  assert.deepEqual(doorAt(hours, today, "07:59"), { now: "early", opens: "08:00" });
  assert.deepEqual(doorAt(hours, today, "08:00"), { now: "open", until: "16:30", lastEntry: true });
  assert.deepEqual(doorAt(hours, today, "16:30"), { now: "late" });
  assert.deepEqual(doorAt(hours, today, "17:30"), { now: "shut", opens: "08:00" });
  // The next morning belongs to the summer hours.
  assert.deepEqual(doorAt(hours, day("2027-02-28"), "20:00"), { now: "shut", opens: "07:30" });
  assert.equal(doorAt({ seasons: [hours.seasons[0]] }, today, "12:00"), null);
});

test("a closed day is closed all day, whether it comes back every year or not", () => {
  assert.deepEqual(doorAt(hours, day("2026-12-25"), "10:00"), { now: "shut", opens: "08:00" });
  assert.deepEqual(doorAt(hours, day("2026-12-24"), "19:00"), { now: "closed" });
  assert.deepEqual(doorAt(hours, day("2027-02-05"), "10:00"), { now: "shut", opens: "08:00" });
  assert.equal(doorAt(hours, day("2028-02-05"), "10:00").now, "open");
});

test("weeks start on Monday", () => {
  assert.deepEqual(["2026-12-28", "2027-01-03"].map((on) => weekdayOf(day(on))), [1, 7]);
});
