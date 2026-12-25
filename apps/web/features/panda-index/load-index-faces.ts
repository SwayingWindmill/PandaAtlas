import "server-only";

import { HOME_PICKS } from "@/features/home/home-picks";
import { loadPickPhoto } from "@/features/profile/load-panda-profile";
import { loadV2PandaCovers } from "@/features/public-content/public-v2";
import type { PhotoFocus } from "@/lib/my-panda/my-panda-store";

export interface IndexFace {
  photo: string | null;
  /** Where the face is, for the photos somebody has looked at. */
  focus: PhotoFocus | null;
}

export type IndexFaces = ReadonlyMap<string, IndexFace>;

/** The photo of each panda, by panda ID. */
export async function loadIndexFaces(pandas: ReadonlyArray<{ id: string; slug: string }>): Promise<IndexFaces> {
  const covers = await loadV2PandaCovers(pandas.map((panda) => panda.id));
  return new Map(await Promise.all(pandas.map(async (panda): Promise<[string, IndexFace]> => {
    const pick = HOME_PICKS.find((item) => item.slug === panda.slug);
    const picked = await loadPickPhoto(panda.slug);
    return [panda.id, {
      photo: (picked ?? covers.get(panda.id))?.url ?? null,
      focus: picked || !pick?.photoId ? pick?.focus ?? null : null,
    }];
  })));
}
