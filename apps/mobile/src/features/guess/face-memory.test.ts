import { facesDue, rememberFace } from "@zhipanda/my-panda";
import { describe, expect, it } from "vitest";

import { type FaceMemory, parseFaceMemory } from "./face-memory";

const TODAY = Date.UTC(2026, 11, 25);
const TOMORROW = Date.UTC(2026, 11, 26);
const question = { questionId: "q1", photoUrl: "https://example.test/a.jpg", options: [{ pandaId: "a", name: "甲", slug: null }] };
const empty: FaceMemory = { known: [], missed: [] };

describe("face memory", () => {
  it("brings a missed face back the next day, until it is named right", () => {
    const missed = rememberFace(empty, { face: { question }, pandaId: "a", correct: false, today: TODAY });
    expect(facesDue(missed, TODAY)).toEqual([]);
    expect(facesDue(missed, TOMORROW).map((item) => item.question)).toEqual([question]);
    expect(rememberFace(missed, { face: { question }, pandaId: "a", correct: true, today: TOMORROW })).toEqual({ known: ["a"], missed: [] });
  });

  it("reads back what was stored and leaves out what is damaged", () => {
    const missed = [{ question, due: TODAY }];
    expect(parseFaceMemory(JSON.stringify({ known: ["a", 4], missed: [...missed, { due: 1 }, null, { due: 1, question: { ...question, options: [{}] } }] }))).toEqual({ known: ["a"], missed });
    for (const stored of [null, "", "{", "null", "[]"]) expect(parseFaceMemory(stored)).toEqual(empty);
  });
});
