import { type FaceMemory as Memory, parseFaces } from "@zhipanda/my-panda";

import type { GuessQuestion } from "./guess";

export type FaceMemory = Memory<{ question: GuessQuestion; due: number }>;

function isMissedFace(value: unknown): value is FaceMemory["missed"][number] {
  const item = value as Partial<FaceMemory["missed"][number]> | null;
  return (
    typeof item?.due === "number" &&
    typeof item.question?.questionId === "string" &&
    typeof item.question.photoUrl === "string" &&
    Array.isArray(item.question.options) &&
    item.question.options.every(
      (option) =>
        typeof option?.pandaId === "string" &&
        typeof option.name === "string" &&
        (option.slug === null || typeof option.slug === "string"),
    )
  );
}

export function parseFaceMemory(stored: string | null): FaceMemory {
  return parseFaces(stored, isMissedFace);
}
