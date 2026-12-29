import { type FaceAnswer, type FaceMemory, parseFaces, rememberFace, visitorDay } from "@zhipanda/my-panda";
import { photoId, photosOf } from "@zhipanda/my-panda/questions";

import { createStoredPref } from "@/lib/stored-pref";

/** What this fan knows of the pandas' faces. It stays on this phone. */
const pref = createStoredPref<FaceMemory>({ key: "zhipanda:faces:v1", parse: parseFaces, serialize: JSON.stringify });

export const useFaceMemory = pref.useValue;

/** The pandas whose faces this fan knows, by id, the first one first. */
export const useKnownFaces = () => pref.useValue()?.known ?? null;

export async function answerFace(answer: Omit<FaceAnswer, "today">): Promise<void> {
  pref.set(rememberFace(await pref.read(), { ...answer, today: visitorDay(new Date()) }));
}

/** Its face was found by the photo that stands for it all over the app. */
export function knowFace(panda: { id: string; slug: string }): Promise<void> {
  const own = photosOf(panda).find(({ file }) => file === null);
  return answerFace({ pandaId: panda.id, correct: true, photos: own ? [photoId(panda, own)] : [] });
}
