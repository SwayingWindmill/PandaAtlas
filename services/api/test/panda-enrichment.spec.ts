import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PandaEnrichmentError, parsePandaEnrichment } from "../src/modules/panda/application/panda-enrichment.js";

const shippedDocument: unknown = JSON.parse(
  readFileSync(new URL("../../../data/curation/panda-enrichment/top-pandas.json", import.meta.url), "utf8"),
);

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe("panda-enrichment parser", () => {
  it("accepts the shipped data/curation/panda-enrichment/top-pandas.json catalog", () => {
    const parsed = parsePandaEnrichment(shippedDocument);
    // Every data release bumps the version, so pin its shape, not its value.
    expect(parsed.version).toMatch(/^\d{4}\.\d{2}\.\d{2}\.\d+$/);
    expect(parsed.items.length).toBeGreaterThanOrEqual(30);
    const leBao = parsed.items.find((item) => item.pandaSlug === "le-bao");
    expect(leBao?.facts.find((fact) => fact.fieldKey === "birth_date")?.value).toBe("2012-07-28");
    const heYe = parsed.items.find((item) => item.pandaSlug === "he-ye-chengdu");
    expect(heYe?.facts.find((fact) => fact.fieldKey === "sex")?.value).toBe("female");
  });

  it("rejects non-https URLs, search redirect URLs, and unknown source keys", () => {
    const httpDoc = clone(shippedDocument) as { sources: Array<{ url: string }> };
    httpDoc.sources[0]!.url = "http://example.com/report";
    expect(() => parsePandaEnrichment(httpDoc)).toThrow(PandaEnrichmentError);

    const redirectDoc = clone(shippedDocument) as { sources: Array<{ url: string }> };
    redirectDoc.sources[0]!.url = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc";
    expect(() => parsePandaEnrichment(redirectDoc)).toThrow(/search redirect/);

    const missingKeyDoc = clone(shippedDocument) as { items: Array<{ facts: Array<{ sourceKeys: string[] }> }> };
    missingKeyDoc.items[0]!.facts[0]!.sourceKeys = ["no-such-source"];
    expect(() => parsePandaEnrichment(missingKeyDoc)).toThrow(/unknown source key/);
  });

  it("rejects mismatched startPrecision, invalid death_date ordering, and invalid lineage", () => {
    const badPrecision = {
      version: "2026.11.22.1",
      updatedAt: "2026-11-22T18:00:00+08:00",
      sources: [
        {
          key: "official-source",
          publisher: "Official Zoo",
          title: "Profile",
          url: "https://example.org/profile",
          lastVerifiedOn: "2026-11-22",
          languageTag: "en",
          accessState: "accessible",
        },
      ],
      items: [
        {
          pandaSlug: "demo-panda",
          currentResidency: {
            placeSlug: "demo-zoo",
            startOn: "2020-01-01",
            startPrecision: "unknown",
            status: "confirmed",
            sourceKeys: ["official-source"],
          },
        },
      ],
    };
    expect(() => parsePandaEnrichment(badPrecision)).toThrow(/unknown/);

    const badDeath = clone(badPrecision) as unknown as {
      items: Array<Record<string, unknown>>;
    };
    badDeath.items[0] = {
      pandaSlug: "demo-panda",
      facts: [
        {
          fieldKey: "birth_date",
          value: "2010-05-01",
          certainty: "confirmed",
          lastVerifiedOn: "2026-11-22",
          sourceKeys: ["official-source"],
        },
        {
          fieldKey: "death_date",
          value: "2009-01-01",
          certainty: "confirmed",
          lastVerifiedOn: "2026-11-22",
          sourceKeys: ["official-source"],
        },
      ],
    };
    expect(() => parsePandaEnrichment(badDeath)).toThrow(/death_date/);

    const selfParent = clone(badPrecision) as unknown as {
      items: Array<Record<string, unknown>>;
    };
    selfParent.items[0] = {
      pandaSlug: "demo-panda",
      lineage: {
        mother: { parentSlug: "demo-panda", status: "confirmed", sourceKeys: ["official-source"] },
      },
    };
    expect(() => parsePandaEnrichment(selfParent)).toThrow(/cannot equal pandaSlug/);

    const sameParents = clone(badPrecision) as unknown as {
      items: Array<Record<string, unknown>>;
    };
    sameParents.items[0] = {
      pandaSlug: "demo-panda",
      lineage: {
        mother: { parentSlug: "parent-a", status: "confirmed", sourceKeys: ["official-source"] },
        father: { parentSlug: "parent-a", status: "confirmed", sourceKeys: ["official-source"] },
      },
    };
    expect(() => parsePandaEnrichment(sameParents)).toThrow(/cannot match/);

    const deceasedResidency = clone(badPrecision) as unknown as {
      items: Array<Record<string, unknown>>;
    };
    deceasedResidency.items[0] = {
      pandaSlug: "demo-panda",
      facts: [
        {
          fieldKey: "life_status",
          value: "deceased",
          certainty: "confirmed",
          lastVerifiedOn: "2026-11-22",
          sourceKeys: ["official-source"],
        },
      ],
      currentResidency: {
        placeSlug: "demo-zoo",
        startOn: "2020-01-01",
        startPrecision: "day",
        status: "confirmed",
        sourceKeys: ["official-source"],
      },
    };
    expect(() => parsePandaEnrichment(deceasedResidency)).toThrow(/deceased/);
  });

  it("parses lifeEvents including unknown precision, null places, trimming, summary bounds, and source dedup", () => {
    const doc = {
      version: "2026.12.20.1",
      updatedAt: "2026-12-20T12:00:00+08:00",
      sources: [
        {
          key: "official-a",
          publisher: "Official Zoo",
          title: "Timeline A",
          url: "https://example.org/a",
          lastVerifiedOn: "2026-12-20",
          languageTag: "zh-CN",
          accessState: "accessible",
        },
        {
          key: "official-b",
          publisher: "Official Zoo",
          title: "Timeline B",
          url: "https://example.org/b",
          lastVerifiedOn: "2026-12-20",
          languageTag: "en",
          accessState: "accessible",
        },
      ],
      items: [
        {
          pandaSlug: "le-bao",
          lifeEvents: [
            {
              eventKey: "transfer-everland-2016",
              eventType: "transfer",
              eventStatus: "completed",
              occurredPrecision: "day",
              occurredOn: "2016-03-03",
              fromPlaceSlug: "dujiangyan-base",
              toPlaceSlug: "everland",
              summary: `  ${"x".repeat(300)}  `,
              sourceKeys: ["official-a", "official-b", "official-a"],
            },
            {
              eventKey: "early-note",
              eventType: "observation",
              eventStatus: "disputed",
              occurredPrecision: "unknown",
              occurredOn: null,
              fromPlaceSlug: null,
              summary: "早年迁移动向存在不同记载。",
              sourceKeys: ["official-b"],
            },
          ],
        },
        {
          pandaSlug: "ai-bao",
          lifeEvents: [
            {
              eventKey: "transfer-everland-2016",
              eventType: "arrival",
              eventStatus: "announced",
              occurredPrecision: "month",
              occurredOn: "2016-03-01",
              toPlaceSlug: "everland",
              summary: "同一年抵达爱宝乐园。",
              sourceKeys: ["official-a"],
            },
          ],
        },
      ],
    };

    const parsed = parsePandaEnrichment(doc);
    expect(parsed.items[0]?.facts).toEqual([]);
    expect(parsed.items[0]?.lifeEvents).toEqual([
      {
        eventKey: "transfer-everland-2016",
        eventType: "transfer",
        eventStatus: "completed",
        occurredPrecision: "day",
        occurredOn: "2016-03-03",
        fromPlaceSlug: "dujiangyan-base",
        toPlaceSlug: "everland",
        summary: "x".repeat(300),
        sourceKeys: ["official-a", "official-b"],
      },
      {
        eventKey: "early-note",
        eventType: "observation",
        eventStatus: "disputed",
        occurredPrecision: "unknown",
        occurredOn: null,
        fromPlaceSlug: null,
        summary: "早年迁移动向存在不同记载。",
        sourceKeys: ["official-b"],
      },
    ]);
    expect(parsed.items[1]?.lifeEvents?.[0]?.eventKey).toBe("transfer-everland-2016");
  });

  it("rejects invalid lifeEvents constraints", () => {
    const base = () => ({
      version: "2026.12.20.1",
      updatedAt: "2026-12-20T12:00:00+08:00",
      sources: [
        {
          key: "official-source",
          publisher: "Official Zoo",
          title: "Profile",
          url: "https://example.org/profile",
          lastVerifiedOn: "2026-12-20",
          languageTag: "en",
          accessState: "accessible",
        },
      ],
      items: [
        {
          pandaSlug: "demo-panda",
          lifeEvents: [
            {
              eventKey: "arrive-2020",
              eventType: "arrival",
              eventStatus: "completed",
              occurredPrecision: "day",
              occurredOn: "2020-01-01",
              toPlaceSlug: "demo-zoo",
              summary: "Arrived at Demo Zoo.",
              sourceKeys: ["official-source"],
            },
          ],
        },
      ],
    });

    const duplicateKey = base();
    duplicateKey.items[0]!.lifeEvents.push({ ...duplicateKey.items[0]!.lifeEvents[0]! });
    expect(() => parsePandaEnrichment(duplicateKey)).toThrow(/duplicate eventKey/);

    const badEventKey = base();
    badEventKey.items[0]!.lifeEvents[0]!.eventKey = "Arrive_2020";
    expect(() => parsePandaEnrichment(badEventKey)).toThrow(/malformed/);

    const badType = base();
    badType.items[0]!.lifeEvents[0]!.eventType = "retirement";
    expect(() => parsePandaEnrichment(badType)).toThrow(/eventType/);

    const badStatus = base();
    badStatus.items[0]!.lifeEvents[0]!.eventStatus = "planned";
    expect(() => parsePandaEnrichment(badStatus)).toThrow(/eventStatus/);

    const badCalendarDate = base();
    badCalendarDate.items[0]!.lifeEvents[0]!.occurredOn = "2026-02-30";
    expect(() => parsePandaEnrichment(badCalendarDate)).toThrow(/not a real day/);

    const unknownWithDate = base();
    unknownWithDate.items[0]!.lifeEvents[0]!.occurredPrecision = "unknown";
    expect(() => parsePandaEnrichment(unknownWithDate)).toThrow(/unknown/);

    const yearMissingDate = base();
    yearMissingDate.items[0]!.lifeEvents[0]!.occurredPrecision = "year";
    (yearMissingDate.items[0]!.lifeEvents[0] as { occurredOn?: string | null }).occurredOn = null;
    expect(() => parsePandaEnrichment(yearMissingDate)).toThrow(/occurredOn/);

    const samePlace = base();
    (samePlace.items[0]!.lifeEvents[0] as Record<string, unknown>).fromPlaceSlug = "demo-zoo";
    expect(() => parsePandaEnrichment(samePlace)).toThrow(/cannot match/);

    const badPlaceSlug = base();
    (badPlaceSlug.items[0]!.lifeEvents[0] as Record<string, unknown>).fromPlaceSlug = "Demo_Zoo";
    expect(() => parsePandaEnrichment(badPlaceSlug)).toThrow(/malformed/);

    const unknownSource = base();
    unknownSource.items[0]!.lifeEvents[0]!.sourceKeys = ["missing-source"];
    expect(() => parsePandaEnrichment(unknownSource)).toThrow(/unknown source key/);

    const blankSummary = base();
    blankSummary.items[0]!.lifeEvents[0]!.summary = "   ";
    expect(() => parsePandaEnrichment(blankSummary)).toThrow(/non-empty string/);

    const tooLongSummary = base();
    tooLongSummary.items[0]!.lifeEvents[0]!.summary = "a".repeat(301);
    expect(() => parsePandaEnrichment(tooLongSummary)).toThrow(/at most 300/);

    const emptyLifeEventsOnly = base();
    emptyLifeEventsOnly.items[0]!.lifeEvents = [];
    expect(() => parsePandaEnrichment(emptyLifeEventsOnly)).toThrow(/at least one of/);
  });
});
