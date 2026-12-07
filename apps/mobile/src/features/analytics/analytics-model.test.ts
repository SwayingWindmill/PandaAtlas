import { describe, expect, it } from "vitest";

import {
  type QueuedEvent,
  cleanProperties,
  enqueue,
  parseConsent,
  parseQueue,
  sendOutcome,
  viewFromPath,
  viewSource,
  withoutSent,
} from "./analytics-model";

function event(id: string): QueuedEvent {
  return { id, name: "app_open", occurredAt: "2026-12-07T00:00:00.000Z", properties: {} };
}

describe("parseConsent", () => {
  it("is unanswered until the fan has chosen", () => {
    expect(parseConsent(null)).toBe("unanswered");
    expect(parseConsent("yes")).toBe("unanswered");
    expect(parseConsent("granted")).toBe("granted");
    expect(parseConsent("declined")).toBe("declined");
  });
});

describe("cleanProperties", () => {
  it("keeps tokens and booleans and leaves out undefined keys", () => {
    expect(cleanProperties({ slug: "fu-bao", source: "find", correct: false, extra: undefined })).toEqual({
      slug: "fu-bao",
      source: "find",
      correct: false,
    });
  });

  it("refuses free text, upper case and CJK, as the API would", () => {
    expect(cleanProperties({ slug: "福宝" })).toBeNull();
    expect(cleanProperties({ slug: "Fu Bao" })).toBeNull();
    expect(cleanProperties({ slug: "" })).toBeNull();
  });
});

describe("enqueue", () => {
  it("drops the oldest past the cap", () => {
    const queue = [event("a"), event("b"), event("c")];
    expect(enqueue(queue, event("d"), 3).map((item) => item.id)).toEqual(["b", "c", "d"]);
  });
});

describe("sendOutcome", () => {
  it("drops a stored batch and one the API refuses for good", () => {
    expect(sendOutcome(200)).toBe("done");
    expect(sendOutcome(400)).toBe("done");
    expect(sendOutcome(401)).toBe("done");
  });

  it("keeps the batch after a network failure, 429 or a server error", () => {
    expect(sendOutcome(null)).toBe("retry");
    expect(sendOutcome(429)).toBe("retry");
    expect(sendOutcome(503)).toBe("retry");
  });
});

describe("withoutSent", () => {
  it("removes only the sent events, so ones queued during the send stay", () => {
    const sent = [event("a"), event("b")];
    expect(withoutSent([...sent, event("c")], sent).map((item) => item.id)).toEqual(["c"]);
  });
});

describe("parseQueue", () => {
  it("survives a broken or foreign value", () => {
    expect(parseQueue(null)).toEqual([]);
    expect(parseQueue("{")).toEqual([]);
    expect(parseQueue('[{"id":1},{"id":"a","name":"app_open","occurredAt":"x","properties":{}}]')).toHaveLength(1);
  });
});

describe("viewFromPath", () => {
  it("records a panda's page with where it was opened from", () => {
    expect(viewFromPath("/pandas/fu-bao", "/find")).toEqual({ name: "panda_view", slug: "fu-bao", source: "find" });
    expect(viewFromPath("/pandas/fu-bao", "/")).toEqual({ name: "panda_view", slug: "fu-bao", source: "today" });
    expect(viewFromPath("/pandas/fu-bao", null)).toEqual({ name: "panda_view", slug: "fu-bao", source: "link" });
  });

  it("does not count coming back from the same panda's sub-page", () => {
    expect(viewFromPath("/pandas/fu-bao", "/pandas/fu-bao/photos")).toBeNull();
    expect(viewFromPath("/pandas/he-hua", "/pandas/fu-bao/family")).toEqual({
      name: "panda_view",
      slug: "he-hua",
      source: "pandas",
    });
  });

  it("records a venue's page and nothing for other routes", () => {
    expect(viewFromPath("/institutions/chengdu-base", "/map")).toEqual({
      name: "institution_view",
      slug: "chengdu-base",
    });
    expect(viewFromPath("/institutions/chengdu-base/checkin", "/institutions/chengdu-base")).toBeNull();
    expect(viewFromPath("/pandas/fu-bao/photos", "/pandas/fu-bao")).toBeNull();
    expect(viewFromPath("/settings", "/me")).toBeNull();
  });
});

describe("viewSource", () => {
  it("names a route the API would refuse as other", () => {
    expect(viewSource("/(tabs)/find")).toBe("other");
  });
});
