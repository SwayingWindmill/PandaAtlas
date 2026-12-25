import { type FaceMemory as Memory, facesDue, parseFaces, rememberFace, withoutQuestion } from "@zhipanda/my-panda";

import type { GuessQuestion } from "@/features/fan/api/types";
import type { PublicLocale } from "@/lib/locales";

/** A face the visitor did not know. The same question comes back on or after `due`. */
export interface MissedFace {
  question: GuessQuestion;
  /** The names in the question are in this language, so it only comes back on pages in it. */
  locale: PublicLocale;
  /** UTC midnight of the day. */
  due: number;
}

export type FaceMemory = Memory<MissedFace>;

export const FACE_MEMORY_KEY = "zhipanda:faces:v1";
const EMPTY: FaceMemory = { known: [], missed: [] };

/** The memory after one answer. A wrong one comes back the next day. */
export function rememberAnswer(
  memory: FaceMemory,
  { question, locale, pandaId, correct, today }: { question: GuessQuestion; locale: PublicLocale; pandaId: string; correct: boolean; today: number },
): FaceMemory {
  return rememberFace(memory, { face: { question, locale }, pandaId, correct, today });
}

export function dueFaces(memory: FaceMemory, locale: PublicLocale, today: number): GuessQuestion[] {
  return facesDue(memory, today).filter((item) => item.locale === locale).map((item) => item.question);
}

function isMissedFace(value: unknown): value is MissedFace {
  const item = value as Partial<MissedFace> | null;
  return typeof item?.due === "number"
    && typeof item.locale === "string"
    && typeof item.question?.questionId === "string"
    && typeof item.question.imageUrl === "string"
    && Array.isArray(item.question.options)
    && item.question.options.every((option) => typeof option?.pandaId === "string" && typeof option.name === "string");
}

export function parseFaceMemory(raw: string | null): FaceMemory {
  return parseFaces(raw, isMissedFace);
}

// Where storage is blocked, the memory lasts for this visit.
let visit = EMPTY;

export function readFaceMemory(): FaceMemory {
  try {
    return parseFaceMemory(window.localStorage.getItem(FACE_MEMORY_KEY));
  } catch {
    return visit;
  }
}

export function writeFaceMemory(memory: FaceMemory): void {
  visit = memory;
  try {
    window.localStorage.setItem(FACE_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // Storage is blocked or full; `visit` still has it.
  }
}

/** A question that is no longer published cannot be asked again. */
export function forgetQuestion(questionId: string): void {
  writeFaceMemory(withoutQuestion(readFaceMemory(), questionId));
}
