import "server-only";

import { HOME_PICKS } from "@zhipanda/my-panda";
import { NO_FACE, photoKey } from "@zhipanda/my-panda/photos";
import { loadPickPhoto } from "@/features/profile/load-panda-profile";
import { loadV2PandaCovers } from "@/features/public-content/public-v2";
import type { PhotoFocus } from "@zhipanda/my-panda";

export interface IndexFace {
  photo: string | null;
  /** Where the face is, for the photos somebody has looked at. */
  focus: PhotoFocus | null;
  credit: string | null;
}

export type IndexFaces = ReadonlyMap<string, IndexFace>;

/** The photo of each panda, by panda ID. */
export async function loadIndexFaces(pandas: ReadonlyArray<{ id: string; slug: string }>): Promise<IndexFaces> {
  const covers = await loadV2PandaCovers(pandas.map((panda) => panda.id));
  return new Map(await Promise.all(pandas.map(async (panda): Promise<[string, IndexFace]> => {
    const pick = HOME_PICKS.find((item) => item.slug === panda.slug);
    // The cover will do when the better photo cannot be read.
    const picked = await loadPickPhoto(panda.slug).catch(() => null);
    const cover = covers.get(panda.id);
    const asset = picked ?? (cover?.url && !NO_FACE.has(photoKey(cover.url)) ? cover : undefined);
    return [panda.id, {
      photo: asset?.url ?? null,
      focus: picked || !pick?.photoId ? pick?.focus ?? null : null,
      credit: asset?.credit ?? asset?.photographer ?? null,
    }];
  })));
}
