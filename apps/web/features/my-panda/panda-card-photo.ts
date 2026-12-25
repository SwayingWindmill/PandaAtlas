import { HOME_PICKS } from "@/features/home/home-picks";
import type { PandaCard } from "@/features/my-panda/panda-card";
import { pandaCoverMedia } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import type { PandaDetail } from "@/lib/types";

/** The card with its photo, and what was set by hand for the well-known pandas: the face, the ground and the city. */
export function withPhoto(card: PandaCard, asset: PandaDetail["media"][number] | undefined, locale: PublicLocale): PandaCard {
  const pick = HOME_PICKS.find((item) => item.slug === card.slug);
  const picked = pick && asset && (!pick.photoId || asset.id === pick.photoId) ? pick : null;
  return {
    ...card,
    photo: asset ? pandaCoverMedia(asset, card.name, locale) : null,
    focus: picked?.focus ?? null,
    ground: picked?.ground ?? null,
    city: pick && pick.placeSlug === card.placeSlug ? pick.city[locale] : card.city,
  };
}
