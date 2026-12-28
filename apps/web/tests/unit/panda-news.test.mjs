import assert from "node:assert/strict";
import test from "node:test";

import { byMonth, eventsBehind, groupEvents, isHappening, kindsOf, tallyOf, typeAmong } from "../../features/news/news.ts";

const event = (more) => ({ eventType: "return", eventStatus: "completed", occurredOn: "2026-01-28", occurredPrecision: "day", fromPlaceId: "ueno", toPlaceId: "bifengxia", participantIds: ["lei-lei"], sourceIds: ["s"], ...more });
const [from, to] = ["2026-01-01", "2026-12-28"];

test("days are counted from the first one, for as long as was announced", () => {
  const count = { label: "回国", since: "2026-12-15", days: 30 };
  assert.deepEqual(tallyOf(count, "2026-12-15"), { day: 1, days: 30 });
  assert.deepEqual(tallyOf(count, "2027-01-13"), { day: 30, days: 30 });
  assert.equal(tallyOf(count, "2027-01-14"), null);
  assert.equal(isHappening({ ongoing: true, count, on: "2026-12-15" }, "2027-01-13"), true);
  assert.equal(isHappening({ ongoing: true, count, on: "2026-12-15" }, "2027-01-14"), false);
  assert.equal(isHappening({ ongoing: false, count, on: "2026-12-15" }, "2026-12-16"), false);
});

test("pandas on one flight are one story, told once", () => {
  const groups = groupEvents([
    event(), event({ participantIds: ["xiao-xiao"] }),
    event({ eventType: "transfer", participantIds: ["xiao-xiao"] }),
    event({ eventType: "transfer", participantIds: ["lei-lei"] }),
    event({ eventType: "announcement" }), event({ eventStatus: "scheduled" }), event({ occurredPrecision: "month" }),
    event({ occurredOn: "2025-12-31" }),
  ], from, to);
  assert.deepEqual(groups.map(({ type, pandaIds }) => [type, pandaIds]), [["return", ["lei-lei", "xiao-xiao"]]]);
});

test("a trip back to the base from another zoo in China is a move, not a return to China", () => {
  const typeOf = typeAmong(new Set(["hangzhou", "chengdu"]));
  const groups = groupEvents([event({ fromPlaceId: "hangzhou" }), event({ participantIds: ["b"], fromPlaceId: undefined })], from, to, typeOf);
  assert.deepEqual(groups.map(({ type }) => type), ["transfer", "return"]);
});

test("a written entry stands for the events of its pandas in those days", () => {
  const events = [event({ occurredOn: "2026-12-15", participantIds: ["rui"] }), event({ occurredOn: "2026-12-16", eventType: "transfer", participantIds: ["rui"] }), event({ occurredOn: "2026-12-15", participantIds: ["other"] }), event({ occurredOn: "2026-10-01", participantIds: ["rui"] })];
  const behind = eventsBehind({ pandaIds: ["rui", "hui"], on: "2026-12-15" }, events);
  assert.deepEqual(behind, events.slice(0, 2));
  assert.deepEqual(kindsOf(behind), ["home", "move"]);
});

test("months and what is in them start with the latest", () => {
  assert.deepEqual(byMonth([{ on: "2026-11-06" }, { on: "2026-12-15" }, { on: "2026-12-22" }]), [
    { month: "2026-12", news: [{ on: "2026-12-22" }, { on: "2026-12-15" }] },
    { month: "2026-11", news: [{ on: "2026-11-06" }] },
  ]);
});
