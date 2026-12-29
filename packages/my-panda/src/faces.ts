/** A panda the fan did not recognise. It comes back on or after `due`, UTC midnight of the day. */
export interface MissedFace {
  pandaId: string;
  due: number;
}

/** What one device remembers of the face game. No account is needed. */
export interface FaceMemory {
  /** Ids of the pandas the fan got right the last time they came up, the latest last. */
  known: string[];
  missed: MissedFace[];
  /** The photos a panda was recognised in. */
  seen: string[];
}

const DAY_MS = 86_400_000;
const AWAY_DAYS = 2;
const MISSED_KEPT = 40;

export interface FaceAnswer {
  pandaId: string;
  /** Right at once. */
  correct: boolean;
  /** The photos it was found in, sooner or later. */
  photos?: readonly string[];
  today: number;
}

/** The memory after one answer. A missed panda comes back in two days. */
export function rememberFace(memory: FaceMemory, { pandaId, correct, photos = [], today }: FaceAnswer): FaceMemory {
  const known = memory.known.filter((id) => id !== pandaId);
  const missed = memory.missed.filter((item) => item.pandaId !== pandaId);
  return {
    known: correct ? [...known, pandaId] : known,
    missed: correct ? missed : [...missed, { pandaId, due: today + AWAY_DAYS * DAY_MS }].slice(-MISSED_KEPT),
    seen: [...new Set([...memory.seen, ...photos])],
  };
}

export function facesDue({ missed }: Pick<FaceMemory, "missed">, today: number): string[] {
  return missed.filter((item) => item.due <= today).map((item) => item.pandaId);
}

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

/** Reads a stored memory. Whatever is damaged is left out. */
export function parseFaces(raw: string | null): FaceMemory {
  let value: Partial<Record<keyof FaceMemory, unknown>> | null;
  try {
    value = JSON.parse(raw ?? "null");
  } catch {
    value = null;
  }
  return {
    known: strings(value?.known),
    missed: Array.isArray(value?.missed) ? value.missed.filter((item): item is MissedFace => typeof item?.pandaId === "string" && typeof item.due === "number") : [],
    seen: strings(value?.seen),
  };
}
