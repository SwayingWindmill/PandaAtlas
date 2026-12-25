import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { GuessQuestion } from "./guess";

const stored = vi.hoisted(() => new Map<string, string>());
const drawn = vi.hoisted(() => ({ count: 0 }));

function question(id: string): GuessQuestion {
  return { questionId: id, photoUrl: `https://photos.test/${id}.jpg`, options: [{ pandaId: "p-answer", name: "和花", slug: "he-hua" }] };
}

vi.mock("./guess", () => ({
  NoQuestionError: class extends Error {},
  loadQuestion: async () => {
    drawn.count += 1;
    return question(`fresh-${drawn.count}`);
  },
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => stored.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      stored.set(key, value);
    },
    removeItem: async (key: string) => {
      stored.delete(key);
    },
  },
}));

beforeEach(() => {
  vi.resetModules();
  stored.clear();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 25, 10) });
});

afterEach(() => {
  vi.useRealTimers();
});

const MISSED = { correct: false, answerPandaId: "p-answer", tips: [] };

it("asks yesterday's missed faces first while the app was never closed, each once", async () => {
  const { faceQueryOptions, keepAnswer } = await import("./face-round");
  const client = new QueryClient();
  const missed: string[] = [];
  for (let step = 0; step < 5; step += 1) {
    const face = await client.fetchQuery(faceQueryOptions({ round: 0, step }));
    missed.push(face.question.questionId);
    await keepAnswer({ round: 0, step }, { question: face.question, chosenId: "p-other", outcome: MISSED });
  }
  // The home page has already picked the next round's first face when the day turns.
  expect((await client.fetchQuery(faceQueryOptions({ round: 1, step: 0 }))).again).toBe(false);

  vi.setSystemTime(new Date(2026, 11, 26, 10));
  const asked: string[] = [];
  for (let step = 0; step < 5; step += 1) {
    const face = await client.fetchQuery(faceQueryOptions({ round: 1, step }));
    expect(face.again).toBe(true);
    asked.push(face.question.questionId);
    await keepAnswer({ round: 1, step }, { question: face.question, chosenId: "p-other", outcome: MISSED });
  }
  expect(asked).toEqual(missed);
  expect((await client.fetchQuery(faceQueryOptions({ round: 2, step: 0 }))).again).toBe(false);
});

it("keeps the face on screen when the page is refreshed on the same day", async () => {
  const { faceQueryOptions } = await import("./face-round");
  const client = new QueryClient();
  const options = faceQueryOptions({ round: 0, step: 0 });
  const observer = new QueryObserver(client, options);
  const stop = observer.subscribe(() => undefined);
  await vi.waitFor(() => expect(observer.getCurrentResult().data).toBeDefined());
  const before = observer.getCurrentResult().data?.question.questionId;

  await client.invalidateQueries({ queryKey: ["public"], refetchType: "none" });
  await client.refetchQueries({ type: "active" });
  expect(observer.getCurrentResult().data?.question.questionId).toBe(before);
  stop();
});
