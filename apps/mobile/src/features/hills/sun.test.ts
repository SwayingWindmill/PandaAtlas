import { describe, expect, it } from "vitest";

import { lightAt, moonAt, sunAt } from "./sun";

const CHENGDU = { lat: 30.7, lng: 104 };
const WASHINGTON = { lat: 38.9, lng: -77 };

describe("the sun over a home", () => {
  it("stands high at local noon and under the ground at local midnight", () => {
    const noon = Date.parse("2026-06-21T05:05:00Z");
    expect(sunAt(noon, CHENGDU).height).toBeGreaterThan(80);
    expect(sunAt(noon, WASHINGTON).height).toBeLessThan(0);
    expect(sunAt(noon + 43_200_000, CHENGDU).height).toBeLessThan(-30);
  });

  it("makes night darker than day", () => {
    const night = lightAt(Date.parse("2026-06-20T17:00:00Z"), CHENGDU).sky[0];
    const day = lightAt(Date.parse("2026-06-21T05:00:00Z"), CHENGDU).sky[0];
    expect(night).toBeLessThan(day);
  });

  it("knows a full moon from a new one", () => {
    // 2026-08-28 04:18 UTC was full, 2026-08-12 17:37 UTC was new.
    expect(Math.abs(moonAt(Date.parse("2026-08-28T04:18:00Z"), CHENGDU).phase - 180)).toBeLessThan(6);
    const dark = moonAt(Date.parse("2026-08-12T17:37:00Z"), CHENGDU).phase;
    expect(Math.min(dark, 360 - dark)).toBeLessThan(6);
  });
});
