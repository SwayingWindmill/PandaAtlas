import "server-only";

import { HOME_PICKS, type PhotoFocus } from "@zhipanda/my-panda";
import { FACES, faceFocus } from "@zhipanda/my-panda/photos";

import type { PublicLocale } from "@/lib/locales";

import { loadIndexFaces } from "./load-index-faces";
import { indexName, type IndexPanda } from "./panda-index";

export type NamedPanda = Pick<IndexPanda, "id" | "slug" | "name_zh" | "name_en">;

export interface NamedFace {
  slug: string;
  name: string;
  photo: string | null;
  focus: PhotoFocus | null;
}

export interface CreditedFace extends NamedFace {
  credit: string | null;
}

/** The name and photo of each panda, by panda ID, with the photo cropped to its face where somebody has looked for it. */
export async function loadNamedFaces(pandas: readonly NamedPanda[], locale: PublicLocale): Promise<ReadonlyMap<string, CreditedFace>> {
  const faces = await loadIndexFaces(pandas);
  return new Map(pandas.map((panda) => {
    const face = faces.get(panda.id);
    const photo = face?.photo ?? null;
    return [panda.id, {
      slug: panda.slug,
      name: indexName(panda, locale),
      photo,
      focus: face?.focus ?? (photo ? faceFocus(panda.slug, photo) : null),
      credit: face?.credit ?? null,
    }];
  }));
}

export const plainFace = ({ slug, name, photo, focus }: NamedFace): NamedFace => ({ slug, name, photo, focus });

/** Best known first: the pandas of the home page, then those with a clear face, then any with a photo. */
export function fame(slug: string, hasPhoto: boolean): number {
  if (HOME_PICKS.some((pick) => pick.slug === slug)) return 0;
  if (!hasPhoto) return 4;
  return FACES[slug]?.clear ? 1 : FACES[slug] ? 2 : 3;
}

/** Commercial use of Pandapia photos is not confirmed yet (issue #961), so none is shown large. */
export function showsLarge<F extends CreditedFace>(face: F | undefined): face is F & { photo: string } {
  return Boolean(face?.photo) && !/pandapia/iu.test(face?.credit ?? "");
}
