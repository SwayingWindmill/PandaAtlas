import { describe, expect, it } from "vitest";

import { CHENGDU, isNight, sunHeight } from "./sun";

const BERLIN = { lat: 52.5, lng: 13.3 };

describe("the sun over a home", () => {
  it("stands where an almanac puts it", () => {
    // Midsummer noon: 90 − latitude + 23.44.
    expect(sunHeight(Date.UTC(2026, 5, 21, 5, 6), CHENGDU)).toBeCloseTo(82.7, 0);
    expect(sunHeight(Date.UTC(2026, 11, 21, 11, 5), BERLIN)).toBeCloseTo(14.1, 0);
  });

  it("is night in one home while it is day in another", () => {
    const evening = Date.UTC(2026, 11, 26, 13);
    expect(isNight(evening, CHENGDU)).toBe(true);
    expect(isNight(evening, BERLIN)).toBe(false);
  });
});
