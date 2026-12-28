import assert from "node:assert/strict";
import test from "node:test";

import { isDark, sunAt, sunHeight } from "@zhipanda/my-panda";
import { frameMap, kilometresBetween, pictureCrop, spreadMarks, toEarth, toScreen } from "@zhipanda/world-map";
import { findMoves } from "../../features/map/panda-map.ts";

const event = (more) => ({ eventType: "return", eventStatus: "completed", occurredOn: "2026-12-15", fromPlaceId: "everland", toPlaceId: "mianyang", participantIds: ["rui-bao"], ...more });

test("pandas that arrived together are one move, and only arrivals at a home count", () => {
  const { moves, thisYear } = findMoves([
    event(), event({ participantIds: ["hui-bao"] }), event({ eventType: "transfer" }),
    event({ occurredOn: "2026-11-28", eventType: "arrival", fromPlaceId: undefined, toPlaceId: "daiza", participantIds: ["ran-ran"] }),
    event({ occurredOn: "2026-10-31", participantIds: ["lang-yue"] }),
    event({ occurredOn: "2026-03-01", participantIds: ["chun-sheng"] }),
    event({ occurredOn: "2025-03-01", participantIds: ["last-year"] }),
    event({ occurredOn: "2026-10-01", eventType: "announcement" }),
    event({ occurredOn: "2027-01-05", eventStatus: "scheduled" }),
    event({ occurredOn: "2026-05", participantIds: ["no-day"] }),
  ], "2026-12-28");
  assert.equal(thisYear, true);
  assert.deepEqual(moves.map((move) => [move.on, move.from, move.pandaIds]), [
    ["2026-12-15", "everland", ["rui-bao", "hui-bao"]],
    ["2026-11-28", null, ["ran-ran"]],
    ["2026-10-31", "everland", ["lang-yue"]],
    ["2026-03-01", "everland", ["chun-sheng"]],
  ]);
});

test("a new year starts with the moves of the past twelve months", () => {
  const { moves, thisYear } = findMoves([event(), event({ occurredOn: "2026-01-02" })], "2027-01-03");
  assert.equal(thisYear, false);
  assert.deepEqual(moves.map((move) => move.on), ["2026-12-15"]);
});

test("a place comes back from the screen to where it was", () => {
  for (const name of ["world", "china"]) {
    const frame = frameMap(name, 1440, 828, false);
    const { x, y } = toScreen(frame, { latitude: 30.73, longitude: 104.15 });
    const back = toEarth(frame, x, y);
    assert.ok(Math.abs(back.latitude - 30.73) < 1e-6 && Math.abs(back.longitude - 104.15) < 1e-6);
  }
});

test("a frame never asks for more than its relief picture shows", () => {
  const sizes = { world: [2600, 1421], china: [2700, 1513] };
  for (const [width, height, narrow] of [[1440, 828, false], [1101, 640, false], [2560, 896, false], [1366, 896, false], [1112, 762, false], [900, 440, true], [760, 440, true], [1024, 560, true]]) {
    for (const [name, [wide, tall]] of Object.entries(sizes)) {
      const crop = pictureCrop(name, frameMap(name, width, height, narrow), wide);
      assert.ok(crop.x >= -1 && crop.y >= -1 && crop.x + crop.width <= wide + 1 && crop.y + crop.height <= tall + 1, `${name} ${width}x${height}: ${JSON.stringify(crop)}`);
    }
  }
});

test("marks end up apart, on the map and clear of the words", () => {
  const busy = [{ left: 60, top: 40, right: 500, bottom: 330 }];
  const marks = Array.from({ length: 22 }, (_, index) => ({ anchorX: 480 + (index % 5) * 9, anchorY: 340 + index * 4, radius: 28 }));
  const placed = spreadMarks(marks, { width: 1440, bottom: 724, gap: 24, crowd: 64, push: 4, busy });
  placed.forEach((mark, index) => {
    assert.ok(mark.x >= 38 && mark.x <= 1402 && mark.y >= 38 && mark.y <= 686);
    assert.ok(!(mark.x > 60 && mark.x < 500 && mark.y > 40 && mark.y < 330), "a mark lies on the words");
    for (const other of placed.slice(index + 1)) assert.ok(Math.hypot(mark.x - other.x, mark.y - other.y) > 56, "two marks overlap");
  });
});

test("measures along the surface", () => {
  const away = kilometresBetween({ latitude: 31.23, longitude: 121.47 }, { latitude: 39.9, longitude: 116.4 });
  assert.ok(Math.abs(away - 1067) < 10, `${away}`);
});

test("the sun stands over the tropic at noon on the longest day", () => {
  const noon = new Date("2026-06-21T12:02:00Z");
  const sun = sunAt(noon);
  assert.ok(Math.abs(sun.latitude - 23.44) < 0.05);
  assert.ok(Math.abs(sunHeight(sun, { latitude: 23.44, longitude: 0 }) - 90) < 0.5);
  assert.equal(isDark(noon, { latitude: 0, longitude: 180 }), true);
});
