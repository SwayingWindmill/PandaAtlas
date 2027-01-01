import type { PandaStatus, PhotoFocus } from "@zhipanda/my-panda";
import type { FamilyMember } from "@zhipanda/my-panda/family";
import type { PandaToFind, PlaceToFind } from "@zhipanda/my-panda/find";

import type { PublicLocale } from "@/lib/locales";

/** A panda as the search shows it, with its parents for the row of its family. */
export interface FindPanda extends PandaToFind, FamilyMember {
  id: string;
  status: PandaStatus;
  photo: string | null;
  focus: PhotoFocus | null;
  /** The same crop as a small picture that is here at once. */
  face: string | null;
  /** The dark colour behind its photo. */
  ground: string | null;
  credit: string | null;
  /** public/heroes has it cut out, to stand in front of its name. */
  cutout: boolean;
  /** The crops of its photo for a tall and a wide window, when the photo can fill one. */
  large: { tall: PhotoFocus; wide: PhotoFocus } | null;
}

export interface FindIndex {
  pandas: FindPanda[];
  places: PlaceToFind[];
}

export type IndexState = FindIndex | "loading" | "failed";

const states = new Map<PublicLocale, IndexState>();
const listeners = new Set<() => void>();

function put(locale: PublicLocale, state: IndexState) {
  states.set(locale, state);
  for (const listener of listeners) listener();
}

/** Reads every panda once a visit, when somebody is about to search. Asking again after a failure tries again. */
export function loadFindIndex(locale: PublicLocale): void {
  const state = states.get(locale);
  if (state && state !== "failed") return;
  put(locale, "loading");
  fetch(`/api/site-search?locale=${locale}`)
    .then(async (response) => put(locale, response.ok ? await response.json() as FindIndex : "failed"))
    .catch(() => put(locale, "failed"));
}

export function subscribeToFindIndex(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const findIndexState = (locale: PublicLocale): IndexState => states.get(locale) ?? "loading";
