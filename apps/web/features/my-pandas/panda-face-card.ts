import type { PhotoFocus } from "@/lib/my-panda/my-panda-store";
import { daysUntilBirthday } from "@/lib/my-panda/panda-day";

/** One request for faces takes at most this many pandas, and a page shows this many at a time. */
export const MAX_FACES = 24;

export interface PandaFaceCard {
  id: string;
  slug: string;
  name: string;
  photo: string | null;
  focus: PhotoFocus | null;
  /** Only given when asked for, and only for a panda known to be alive. */
  birthDate: string | null;
}

/** The pandas whose birthday comes first go first; those without one keep their order behind them. */
export function byNextBirthday(faces: readonly PandaFaceCard[], today: number): Array<PandaFaceCard & { days: number | null }> {
  return faces
    .map((face) => ({ ...face, days: face.birthDate ? daysUntilBirthday(face.birthDate, today) : null }))
    .sort((left, right) => (left.days ?? 400) - (right.days ?? 400));
}
