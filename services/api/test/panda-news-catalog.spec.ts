import { describe, expect, it } from "vitest";
import { PandaNewsCatalogError, publishedPandaNews } from "../src/modules/catalog/application/panda-news-catalog.js";

function item(overrides: Record<string, unknown> = {}) {
  return {
    id: "a-1",
    status: "published",
    pandaSlugs: ["p-a", "p-b"],
    happenedOn: "2026-12-15",
    title: "回国",
    line: "住进隔离圈舍，至少 30 天。",
    ongoing: true,
    count: { label: "回国", since: "2026-12-15", days: 30 },
    photos: [{ url: "https://www.zhipanda.com/panda-news/a.webp", pandaSlug: "p-b", credit: "基地" }],
    sourceUrl: "https://example.org/a",
    sourcePublisher: "基地",
    publishedOn: "2026-12-16",
    updatedAt: "2026-12-16T09:00:00+08:00",
    ...overrides,
  };
}

const row = (items: unknown[]) => ({ version: "v1", document: { version: "v1", items } });

describe("publishedPandaNews", () => {
  it("is empty when no row is stored", () => {
    expect(publishedPandaNews(null)).toEqual({ version: "", items: [] });
  });

  it("drops drafts and status, the latest first", () => {
    const list = publishedPandaNews(
      row([item(), item({ id: "b", happenedOn: "2026-12-18", count: null, photos: [] }), item({ id: "c", status: "draft" })]),
    );
    expect(list.items.map((entry) => entry.id)).toEqual(["b", "a-1"]);
    expect(list.items[1]).toEqual(Object.fromEntries(Object.entries(item()).filter(([key]) => key !== "status")));
  });

  it("keeps the English words of an entry", () => {
    const en = { title: "Back in Sichuan", line: "In quarantine for at least 30 days." };
    expect(publishedPandaNews(row([item({ en })])).items[0]!.en).toEqual(en);
  });

  it.each([
    ["English without a line", { en: { title: "Back in Sichuan" } }],
    ["no panda", { pandaSlugs: [] }],
    ["a day that does not exist", { happenedOn: "2026-13-01" }],
    ["a line over 40 characters", { line: "长".repeat(41) }],
    ["a count of one day", { count: { label: "回国", since: "2026-12-15", days: 1 } }],
    ["a count without its first day", { count: { label: "回国", days: 30 } }],
    ["a photo of another panda", { photos: [{ url: "https://example.org/a.webp", pandaSlug: "p-c", credit: "基地" }] }],
    ["a photo that is not https", { photos: [{ url: "http://example.org/a.webp", pandaSlug: "p-a", credit: "基地" }] }],
    ["a source that is not https", { sourceUrl: "http://example.org/a" }],
    ["updatedAt without offset", { updatedAt: "2026-12-16T09:00:00" }],
    ["an unknown key", { headline: "x" }],
  ])("refuses %s", (_, overrides) => {
    expect(() => publishedPandaNews(row([item(overrides)]))).toThrow(PandaNewsCatalogError);
  });

  it("refuses a duplicate id and a version that does not match", () => {
    expect(() => publishedPandaNews(row([item(), item()]))).toThrow(PandaNewsCatalogError);
    expect(() => publishedPandaNews({ version: "v2", document: { version: "v1", items: [] } })).toThrow(PandaNewsCatalogError);
  });
});
