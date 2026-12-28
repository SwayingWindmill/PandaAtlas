import { describe, expect, it } from "vitest";

import {
  assertFacilityVisitGuide,
  assertInstitutionProfile,
  type FacilityVisitGuide,
  type InstitutionProfile,
} from "../src/modules/places/application/visitor-content.js";

const profile: InstitutionProfile = {
  kind: "zoo",
  summary: { zh: "示例", en: "Sample" },
  websiteUrl: "https://zoo.example/",
  liveCamUrl: "https://zoo.example/cam",
  verifiedOn: "2026-10-23",
  sourceUrls: ["https://zoo.example/pandas"],
};

const guide: FacilityVisitGuide = {
  openingHours: { en: "9 to 5" },
  tips: [{ topic: "best_time", text: { zh: "早上去" } }],
  verifiedOn: "2026-10-23",
  sourceUrls: ["https://zoo.example/visit"],
};

function codeOf(run: () => void): string | undefined {
  try {
    run();
    return undefined;
  } catch (error) {
    return (error as { code?: string }).code;
  }
}

describe("visitor content", () => {
  it("accepts a sourced profile and guide, and absent content", () => {
    expect(() => assertInstitutionProfile(profile)).not.toThrow();
    expect(() => assertFacilityVisitGuide(guide)).not.toThrow();
    expect(() => assertInstitutionProfile(undefined)).not.toThrow();
    expect(() => assertFacilityVisitGuide(undefined)).not.toThrow();
  });

  it("rejects unknown kinds, plain http links and unsourced profiles", () => {
    expect(codeOf(() => assertInstitutionProfile({ ...profile, kind: "aquarium" as never }))).toBe("places.institutionKind");
    expect(codeOf(() => assertInstitutionProfile({ ...profile, liveCamUrl: "http://zoo.example/cam" }))).toBe("places.visitorUrl");
    expect(codeOf(() => assertInstitutionProfile({ ...profile, sourceUrls: [] }))).toBe("places.visitorSources");
    expect(codeOf(() => assertInstitutionProfile({ ...profile, verifiedOn: "Oct 2026" }))).toBe("places.visitorVerifiedOn");
  });

  it("rejects empty or overlong text and unknown tip topics", () => {
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, admission: {} }))).toBe("places.visitorTextEmpty");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, pandaArea: { en: "x".repeat(601) } }))).toBe("places.visitorTextLength");
    expect(
      codeOf(() => assertFacilityVisitGuide({ ...guide, tips: [{ topic: "food" as never, text: { en: "Snacks" } }] })),
    ).toBe("places.visitTipTopic");
  });

  it("checks viewing windows and photo spots", () => {
    const viewing = { activeWindows: [{ start: "09:00", end: "11:00" }, { start: "14:30", end: "16:30" }], napWindow: { start: "12:00", end: "14:30" } };
    expect(() => assertFacilityVisitGuide({ ...guide, viewing, photoSpots: [{ name: { zh: "外场东侧" }, window: { start: "09:00", end: "10:00" } }] })).not.toThrow();
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, viewing: { activeWindows: [] } }))).toBe("places.visitorViewing");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, viewing: { activeWindows: [{ start: "9:00", end: "11:00" }] } }))).toBe("places.visitorTime");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, viewing: { activeWindows: [{ start: "11:00", end: "10:00" }] } }))).toBe("places.visitorTime");
    expect(
      codeOf(() => assertFacilityVisitGuide({ ...guide, viewing: { activeWindows: [{ start: "09:00", end: "11:00" }, { start: "10:30", end: "12:00" }] } })),
    ).toBe("places.visitorViewing");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, photoSpots: [{ name: {} }] }))).toBe("places.visitorTextEmpty");
  });

  it("checks hours, routes and taxis", () => {
    const winter = { from: "11-01", to: "02-29", open: "08:00", afternoonFrom: "12:00", lastEntry: "16:30", close: "17:30" };
    const routes = [{ to: { zh: "南门" }, stops: [{ name: { zh: "市区" }, by: "metro" as const }, { name: { zh: "南门" } }] }];
    const taxis = [{ from: { zh: "春熙路" }, yuan: 40, minutes: [25, 35] as [number, number] }];
    expect(() => assertFacilityVisitGuide({ ...guide, hours: { seasons: [winter], closedOn: ["12-25", "2027-11-25"], restWeekday: 1 }, routes, taxis })).not.toThrow();
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, hours: { seasons: [] } }))).toBe("places.visitorHours");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, hours: { seasons: [{ ...winter, from: "11/01" }] } }))).toBe("places.visitorHours");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, hours: { seasons: [{ ...winter, lastEntry: "18:00" }] } }))).toBe("places.visitorTime");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, hours: { seasons: [winter], closedOn: ["Christmas"] } }))).toBe("places.visitorHours");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, hours: { seasons: [winter], restWeekday: 0 } }))).toBe("places.visitorHours");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, routes: [{ to: { zh: "南门" }, stops: [] }] }))).toBe("places.visitorRoutes");
    expect(codeOf(() => assertFacilityVisitGuide({ ...guide, taxis: [{ ...taxis[0]!, minutes: [35, 25] }] }))).toBe("places.visitorTaxi");
  });
});
