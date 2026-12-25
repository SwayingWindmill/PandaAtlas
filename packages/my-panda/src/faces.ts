/** A round of 认脸 gets harder towards the end. */
export const FACE_ROUND = ["easy", "easy", "easy", "medium", "hard"] as const;

/** A face the fan did not know. The same question comes back on or after `due`, UTC midnight of the day. */
export interface MissedFace {
  question: { questionId: string };
  due: number;
}

/** What one device remembers of the face game. No account is needed. */
export interface FaceMemory<M extends MissedFace> {
  /** Ids of the pandas the fan named right the last time they came up. */
  known: string[];
  missed: M[];
}

const DAY_MS = 86_400_000;
const MISSED_KEPT = 40;

/** The memory after one answer. A wrong one comes back the next day. */
export function rememberFace<M extends MissedFace>(
  memory: FaceMemory<M>,
  { face, pandaId, correct, today }: { face: Omit<M, "due">; pandaId: string; correct: boolean; today: number },
): FaceMemory<M> {
  const missedNow = { ...face, due: today + DAY_MS } as M;
  const known = memory.known.filter((id) => id !== pandaId);
  const missed = memory.missed.filter((item) => item.question.questionId !== missedNow.question.questionId);
  return correct ? { known: [...known, pandaId], missed } : { known, missed: [...missed, missedNow].slice(-MISSED_KEPT) };
}

export function facesDue<M extends MissedFace>(memory: FaceMemory<M>, today: number): M[] {
  return memory.missed.filter((item) => item.due <= today);
}

/** A question that is no longer published cannot be asked again. */
export function withoutQuestion<M extends MissedFace>(memory: FaceMemory<M>, questionId: string): FaceMemory<M> {
  return { ...memory, missed: memory.missed.filter((item) => item.question.questionId !== questionId) };
}

/** Reads a stored memory. Whatever is damaged is left out. */
export function parseFaces<M extends MissedFace>(raw: string | null, isMissed: (value: unknown) => value is M): FaceMemory<M> {
  if (!raw) return { known: [], missed: [] };
  try {
    const value = JSON.parse(raw) as Partial<FaceMemory<M>> | null;
    return {
      known: Array.isArray(value?.known) ? value.known.filter((id) => typeof id === "string") : [],
      missed: Array.isArray(value?.missed) ? value.missed.filter(isMissed) : [],
    };
  } catch {
    return { known: [], missed: [] };
  }
}
