import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ authedApi: {} }));

const { sortCollections } = await import("./collections");

const collection = (name: string, updatedAt: string) => ({
  collectionId: name,
  name,
  pandaIds: [],
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt,
});

describe("collections", () => {
  it("puts the most recently changed collection first", () => {
    const sorted = sortCollections([
      collection("旧的", "2026-10-01T00:00:00Z"),
      collection("新的", "2026-10-27T00:00:00Z"),
    ]);
    expect(sorted.map((item) => item.name)).toEqual(["新的", "旧的"]);
  });
});
