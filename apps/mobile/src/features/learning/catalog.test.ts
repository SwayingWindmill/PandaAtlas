import { describe, expect, it } from "vitest";

import { CatalogUnavailable, type LearningDocument, assembleCatalog, learningText } from "./catalog";

const text = { zh: "[草稿] 黑眼圈", en: "[draft] Eye patches" };
const source = { title: text, url: null, citedOn: null };

const bundled: LearningDocument = {
  version: "2026.10.29.1",
  articles: [],
  terms: [
    { slug: "draft-term", status: "draft", term: text, definition: text, relatedSlugs: [], sources: [source] },
    {
      slug: "live-term",
      status: "published",
      term: { zh: "已发布", en: "Published" },
      definition: text,
      relatedSlugs: [],
      sources: [{ title: text, url: "https://www.panda.org.cn/", citedOn: "2026-10-29" }],
    },
  ],
  faceGuides: [],
  challenges: [
    {
      slug: "bao-li-round",
      status: "draft",
      answerPandaSlug: "bao-li",
      decoyPandaSlugs: ["lun-lun", "lei-lei", "yang-yang"],
      prompt: { zh: "[草稿] 看照片，选出这只熊猫", en: "[draft] Which panda is this?" },
      tip: { zh: "[草稿] 占位提示。", en: "[draft] Placeholder tip." },
      sources: [source],
    },
  ],
};

describe("assembleCatalog", () => {
  it("shows only the published API catalog in a production build", () => {
    const remote = assembleCatalog(null, bundled, true);
    const production = assembleCatalog(
      { version: "2026.10.29.1", articles: [], terms: remote.terms.filter((term) => term.slug === "live-term"), faceGuides: [], challenges: [] },
      bundled,
      false,
    );
    expect(production.terms.map((term) => term.slug)).toEqual(["live-term"]);
    expect(production.challenges).toEqual([]);
  });

  it("fails when a production build cannot read the catalog", () => {
    expect(() => assembleCatalog(null, bundled, false)).toThrow(CatalogUnavailable);
  });
});

describe("learningText", () => {
  it("shows Chinese when English is missing, blank, or requested", () => {
    expect(learningText({ zh: "黑眼圈" })).toBe("黑眼圈");
    expect(learningText({ zh: "黑眼圈", en: "" })).toBe("黑眼圈");
    expect(learningText({ zh: "黑眼圈", en: "   " })).toBe("黑眼圈");
    expect(learningText({ zh: "黑眼圈" }, "en")).toBe("黑眼圈");
    expect(learningText({ zh: "黑眼圈", en: "Eye patches" }, "en")).toBe("Eye patches");
    expect(learningText({ zh: "", en: "Eye patches" })).toBe("Eye patches");
  });
});
