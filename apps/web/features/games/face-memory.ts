import { type FaceAnswer, type FaceMemory, parseFaces, rememberFace, visitorDay } from "@zhipanda/my-panda";

export const FACE_MEMORY_KEY = "zhipanda:faces:v1";

// Where storage is blocked, the memory lasts for this visit.
let visit: FaceMemory = parseFaces(null);

export function readFaceMemory(): FaceMemory {
  try {
    return parseFaces(window.localStorage.getItem(FACE_MEMORY_KEY));
  } catch {
    return visit;
  }
}

/** Keeps one answer in this browser, and gives back all that is known now. */
export function keepAnswer(answer: Omit<FaceAnswer, "today">): FaceMemory {
  visit = rememberFace(readFaceMemory(), { ...answer, today: visitorDay(new Date()) });
  try {
    window.localStorage.setItem(FACE_MEMORY_KEY, JSON.stringify(visit));
  } catch {
    // Storage is blocked or full; `visit` still has it.
  }
  return visit;
}
