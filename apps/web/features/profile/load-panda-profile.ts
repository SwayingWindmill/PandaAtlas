import "server-only";

import { cache } from "react";

import { HOME_PICKS } from "@/features/home/home-picks";
import { buildPandaProfile, namedRelatives, withOwnRecord, type PandaProfile, type V2PandaDetail } from "@/features/profile/panda-profile";
import { recordedHome, type RecordedHome } from "@/features/profile/recorded-home";
import { loadV2PandaCovers } from "@/features/public-content/public-v2";
import { EMPTY_EVIDENCE_MAP, mapMedia, type V2Panda } from "@/features/public-content/public-v2-hydration";
import type { PublicLocale } from "@/lib/locales";
import { publicMediaUrl } from "@/lib/media/public-media";
import { readPublicResource, requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";
import type { PandaDetail } from "@/lib/types";

/** One covers request takes at most this many pandas. */
const MAX_COVERS = 50;

/** Finds a panda by its slug, an old slug or its ID. */
const loadDetail = cache(async (reference: string): Promise<V2PandaDetail | null> =>
  readPublicResource(await settlePublicRead(createServerV2Client().GET("/api/v2/pandas/{slug}", {
    params: { path: { slug: reference } },
  }))));

/** The basics of one panda, with what only its own record says. */
export async function loadPandaRecord(reference: string): Promise<V2Panda | null> {
  const detail = await loadDetail(reference);
  return detail && withOwnRecord(detail.panda);
}

/** Where a panda without a published home was last written down to live. */
export async function loadRecordedHome(reference: string, locale: PublicLocale): Promise<RecordedHome | null> {
  const [detail, places] = await Promise.all([loadDetail(reference), settlePublicRead(createServerV2Client().GET("/api/v2/places"))]);
  return detail && recordedHome(detail.panda, requirePublicCollection(places).items, locale);
}

/** One gallery photo of a panda, or null when it is no longer published. */
export async function loadPandaPhoto(reference: string, assetId: string): Promise<PandaDetail["media"][number] | null> {
  const media = (await loadDetail(reference))?.media.find((item) => item.assetId === assetId);
  return media ? mapMedia(media, EMPTY_EVIDENCE_MAP, publicMediaUrl) : null;
}

/** The photo chosen by hand for a well-known panda whose cover hides its face. */
export async function loadPickPhoto(slug: string): Promise<PandaDetail["media"][number] | null> {
  const photoId = HOME_PICKS.find((pick) => pick.slug === slug)?.photoId;
  return photoId ? loadPandaPhoto(slug, photoId) : null;
}

export const loadPandaProfile = cache(async (reference: string, locale: PublicLocale): Promise<PandaProfile | null> => {
  const client = createServerV2Client();
  const [detail, places, lineage] = await Promise.all([
    loadDetail(reference.trim()),
    settlePublicRead(client.GET("/api/v2/places")),
    settlePublicRead(client.GET("/api/v2/lineage")),
  ]);
  if (!detail) return null;

  const named = (await Promise.all(namedRelatives(detail.panda).map(async (item) => {
    const relative = await loadDetail(item.reference);
    return relative ? [{ ...item, panda: relative.panda }] : [];
  }))).flat();
  const covers = await loadV2PandaCovers([...detail.relatives, ...named.map((item) => item.panda)].map((panda) => panda.pandaId).slice(0, MAX_COVERS));

  return buildPandaProfile({
    detail,
    places: requirePublicCollection(places).items,
    lineage: requirePublicCollection(lineage).items,
    named,
    relativePhotos: new Map([...covers].flatMap(([id, media]) => (media.url ? [[id, media.url]] : []))),
    photoUrl: (media) => publicMediaUrl(media.objectKey),
    locale,
  });
});
