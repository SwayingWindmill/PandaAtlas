import { queryOptions } from "@tanstack/react-query";
import { FACE_ROUND, facesDue, rememberFace, visitorDay, withoutQuestion } from "@zhipanda/my-panda";
import { useSyncExternalStore } from "react";

import { createStoredPref } from "@/lib/stored-pref";

import { type FaceMemory, parseFaceMemory } from "./face-memory";
import { type GuessDifficulty, type GuessOutcome, type GuessQuestion, NoQuestionError, loadQuestion } from "./guess";

const memory = createStoredPref<FaceMemory>({ key: "zhipanda:faces:v1", parse: parseFaceMemory, serialize: JSON.stringify });
export const useFaceMemory = memory.useValue;

export interface AnsweredFace {
  question: GuessQuestion;
  chosenId: string;
  outcome: GuessOutcome;
}

/** Where the fan is: which round since the app opened, which of its faces, and the answers so far. */
interface FaceRound {
  round: number;
  step: number;
  answers: readonly AnsweredFace[];
}

// The home page shows the photo the 认脸 tab asks next, so the round lives outside both.
let current: FaceRound = { round: 0, step: 0, answers: [] };
const listeners = new Set<() => void>();

function set(next: FaceRound): void {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFaceRound(): FaceRound {
  return useSyncExternalStore(subscribe, () => current, () => current);
}

/** The first face without an answer, in the next round once this one is done. */
export function upcomingFace({ round, answers }: FaceRound): { round: number; step: number } {
  return answers.length < FACE_ROUND.length ? { round, step: answers.length } : { round: round + 1, step: 0 };
}

export function goToUpcomingFace(): void {
  const next = upcomingFace(current);
  set({ ...next, answers: next.round === current.round ? current.answers : [] });
}

/** After the last answer, on to the result. */
export function finishRound(): void {
  set({ ...current, step: FACE_ROUND.length });
}

/** Keeps an answer, unless the fan has moved on from that face since. */
export async function keepAnswer(at: { round: number; step: number }, answer: AnsweredFace): Promise<void> {
  const { question, outcome } = answer;
  const before = await memory.read();
  memory.set(
    rememberFace(before, { face: { question }, pandaId: outcome.answerPandaId, correct: outcome.correct, today: visitorDay(new Date()) }),
  );
  if (current.round === at.round && current.answers.length === at.step) set({ ...current, answers: [...current.answers, answer] });
}

export async function forgetFace(questionId: string): Promise<void> {
  memory.set(withoutQuestion(await memory.read(), questionId));
}

const DRAWS = 4;
const asked = new Set<string>();

async function draw(difficulty: GuessDifficulty): Promise<GuessQuestion> {
  try {
    return await loadQuestion(difficulty);
  } catch (error) {
    // Not every level has a question.
    if (error instanceof NoQuestionError) return loadQuestion();
    throw error;
  }
}

interface UpcomingFace {
  question: GuessQuestion;
  again: boolean;
  /** The fan's day it was picked. */
  day: number;
}

/** The faces missed on an earlier day come first, then a fresh draw. An answer takes a face off the due list. */
async function nextFace(step: number): Promise<UpcomingFace> {
  const day = visitorDay(new Date());
  const [due] = facesDue(await memory.read(), day);
  if (due) {
    asked.add(due.question.questionId);
    return { question: due.question, again: true, day };
  }
  const difficulty = FACE_ROUND[step] ?? "easy";
  let question = await draw(difficulty);
  // Draws are random, so a face already asked can come up again.
  for (let draws = 1; asked.has(question.questionId) && draws < DRAWS; draws += 1) question = await draw(difficulty);
  asked.add(question.questionId);
  return { question, again: false, day };
}

export function faceQueryOptions({ round, step }: { round: number; step: number }) {
  return queryOptions({
    queryKey: ["public", "face", round, step],
    queryFn: () => nextFace(step),
    // Pull to refresh keeps the photo. The next day it is picked again, so that a missed face can come first.
    staleTime: ({ state }) => (state.data?.day === visitorDay(new Date()) ? "static" : 0),
    gcTime: Infinity,
    retry: false,
    networkMode: "always",
  });
}
