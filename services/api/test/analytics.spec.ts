import { describe, expect, it } from "vitest";

import { acceptAnalyticsEvent } from "../src/modules/analytics/application/analytics-events.js";
import {
  AnalyticsApplication,
  type AnalyticsRecord,
} from "../src/modules/analytics/application/analytics.application.js";

const NOW = new Date("2026-12-07T12:00:00Z");
const ID = "6f1c2c3e-8b7a-4d5e-9f00-112233445566";

describe("acceptAnalyticsEvent", () => {
  it("keeps an allowed event with allowed properties", () => {
    expect(
      acceptAnalyticsEvent(
        { id: ID, name: "panda_view", occurredAt: "2026-12-07T11:59:00Z", properties: { slug: "he-hua", source: "today" } },
        NOW,
      ),
    ).toEqual({
      id: ID,
      name: "panda_view",
      occurredAt: new Date("2026-12-07T11:59:00Z"),
      properties: { slug: "he-hua", source: "today" },
    });
  });

  it("drops an unknown event name", () => {
    expect(acceptAnalyticsEvent({ id: ID, name: "page_scroll", occurredAt: NOW.toISOString() }, NOW)).toBeNull();
  });

  it("drops an event that carries a property the event does not allow", () => {
    expect(
      acceptAnalyticsEvent({ id: ID, name: "app_open", occurredAt: NOW.toISOString(), properties: { city: "chengdu" } }, NOW),
    ).toBeNull();
  });

  it.each([["花花"], ["I love this panda"], ["A-Upper"], [""], [42]])("drops free text or non-token value %j", (slug) => {
    expect(
      acceptAnalyticsEvent({ id: ID, name: "panda_follow", occurredAt: NOW.toISOString(), properties: { slug } }, NOW),
    ).toBeNull();
  });

  it("checks boolean properties by type", () => {
    const answer = (correct: unknown) =>
      acceptAnalyticsEvent({ id: ID, name: "guess_answer", occurredAt: NOW.toISOString(), properties: { correct } }, NOW);
    expect(answer(true)?.properties).toEqual({ correct: true });
    expect(answer("true")).toBeNull();
  });

  it("drops events older than 30 days or more than a day ahead", () => {
    const at = (occurredAt: string) => acceptAnalyticsEvent({ id: ID, name: "app_open", occurredAt }, NOW);
    expect(at("2026-11-08T12:00:00Z")).not.toBeNull();
    expect(at("2026-11-07T11:00:00Z")).toBeNull();
    expect(at("2026-12-08T11:00:00Z")).not.toBeNull();
    expect(at("2026-12-08T13:00:00Z")).toBeNull();
    expect(at("not a date")).toBeNull();
  });

  it("does not treat inherited object keys as event names", () => {
    expect(acceptAnalyticsEvent({ id: ID, name: "constructor", occurredAt: NOW.toISOString() }, NOW)).toBeNull();
  });
});

describe("AnalyticsApplication", () => {
  function application() {
    const records: AnalyticsRecord[] = [];
    const app = new AnalyticsApplication({
      record: (input) => {
        records.push(input);
        return Promise.resolve();
      },
    });
    return { app, records };
  }

  const batch = {
    installId: "0a0b0c0d-0000-4000-8000-000000000001",
    platform: "ios" as const,
    appVersion: "1.4.0",
    events: [
      { id: ID, name: "app_open", occurredAt: NOW.toISOString() },
      { id: "6f1c2c3e-8b7a-4d5e-9f00-112233445567", name: "unknown_event", occurredAt: NOW.toISOString() },
    ],
  };

  it("stores accepted events with the account and counts the rejected ones", async () => {
    const { app, records } = application();
    await expect(app.record(batch, "acct-1", NOW)).resolves.toEqual({ accepted: 1, rejected: 1 });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ installId: batch.installId, accountId: "acct-1", platform: "ios" });
    expect(records[0]?.events.map((event) => event.name)).toEqual(["app_open"]);
  });

  it("writes nothing when every event is rejected", async () => {
    const { app, records } = application();
    await expect(app.record({ ...batch, events: [batch.events[1]!] }, null, NOW)).resolves.toEqual({
      accepted: 0,
      rejected: 1,
    });
    expect(records).toHaveLength(0);
  });
});
