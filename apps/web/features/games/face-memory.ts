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

/** What this browser remembers of the face game. No account is needed. */
export interface FaceMemory {
  /** Ids of the pandas the visitor named right the last time they came up. */
  known: string[];
  missed: MissedFace[];
}

export const FACE_MEMORY_KEY = "zhipanda:faces:v1";
const DAY_MS = 86_400_000;
const MISSED_KEPT = 40;
const EMPTY: FaceMemory = { known: [], missed: [] };

/** The memory after one answer. A wrong one comes back the next day. */
export function rememberAnswer(
  memory: FaceMemory,
  { question, locale, pandaId, correct, today }: { question: GuessQuestion; locale: PublicLocale; pandaId: string; correct: boolean; today: number },
): FaceMemory {
  const known = memory.known.filter((id) => id !== pandaId);
  const missed = memory.missed.filter((item) => item.question.questionId !== question.questionId);
  return correct
    ? { known: [...known, pandaId], missed }
    : { known, missed: [...missed, { question, locale, due: today + DAY_MS }].slice(-MISSED_KEPT) };
}

export function dueFaces(memory: FaceMemory, locale: PublicLocale, today: number): GuessQuestion[] {
  return memory.missed.filter((item) => item.locale === locale && item.due <= today).map((item) => item.question);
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
  if (!raw) return EMPTY;
  try {
    const value = JSON.parse(raw) as Partial<FaceMemory> | null;
    return {
      known: Array.isArray(value?.known) ? value.known.filter((id) => typeof id === "string") : [],
      missed: Array.isArray(value?.missed) ? value.missed.filter(isMissedFace) : [],
    };
  } catch {
    return EMPTY;
  }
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
  const memory = readFaceMemory();
  writeFaceMemory({ ...memory, missed: memory.missed.filter((item) => item.question.questionId !== questionId) });
}
