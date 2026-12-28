import type { PhotoFocus } from "@zhipanda/my-panda";
import { fitsLarge } from "@zhipanda/my-panda/photos";

import type { PublicLocale } from "@/lib/locales";

import { HEROES, heroCredit } from "./heroes.ts";

interface Pictured {
  slug: string;
  photo: string | null;
  focus: PhotoFocus | null;
  credit: string | null;
}

/** The face in a photo of public/heroes is this far down when its sides or its top are cut off. */
const HERO_FOCUS: PhotoFocus = { x: 50, y: 70, zoom: 1 };

/** The first of them there is a good large photo of: their own, else the one that opens a page. */
export function largePhotoAmong<F extends Pictured>(pandas: ReadonlyArray<F | undefined>, locale: PublicLocale): (F & { photo: string }) | null {
  for (const panda of pandas) {
    if (!panda) continue;
    // Commercial use of Pandapia photos is not confirmed yet (issue #961), so none is shown large.
    if (panda.photo && fitsLarge(panda.photo) && !/pandapia/iu.test(panda.credit ?? "")) return { ...panda, photo: panda.photo };
    if (panda.slug in HEROES) return { ...panda, photo: `/heroes/${panda.slug}.webp`, focus: HERO_FOCUS, credit: heroCredit(panda.slug, locale) };
  }
  return null;
}
