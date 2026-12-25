"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import type { PandaCard } from "@/features/my-panda/panda-card";
import { forgetMyPanda, saveMyPanda, useMyPanda, type MyPanda } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";

/** The card, or null when the panda is no longer published. */
async function fetchPandaCard(slug: string, locale: PublicLocale): Promise<PandaCard | null> {
  const response = await fetch(`/api/my-panda/${encodeURIComponent(slug)}?locale=${locale}`, { credentials: "omit" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Panda card ${slug}: ${response.status}`);
  return response.json() as Promise<PandaCard>;
}

export function toMyPanda({ slug, nameZh, nameEn, photo, focus }: PandaCard): MyPanda {
  return { slug, nameZh, nameEn, photo: photo?.src ?? null, focus };
}

/** What this browser remembers about the chosen panda, shown until its card arrives or when it cannot. */
function rememberedCard(mine: MyPanda, locale: PublicLocale): PandaCard {
  return {
    id: mine.slug,
    slug: mine.slug,
    name: locale === "zh" ? mine.nameZh : mine.nameEn,
    nameZh: mine.nameZh,
    nameEn: mine.nameEn,
    href: `/${locale}/pandas/${mine.slug}`,
    status: "unknown",
    birthDate: null,
    placeSlug: null,
    placeName: null,
    city: null,
    timeZone: null,
    birthdayMates: [],
    // The stored photo has no photographer with it, so it stays out of the large frame.
    photo: null,
    focus: null,
    ground: null,
  };
}

/** The visitor's panda as it is published now, or null when none is chosen. `failed` means that only its name is known. */
export function useMyPandaCard({ locale, picks = [], onLost }: {
  locale: PublicLocale;
  /** Cards the page already has. */
  picks?: PandaCard[];
  /** The chosen panda is no longer published, and the choice is cleared. */
  onLost: (name: string) => void;
}): { panda: PandaCard | null; failed: boolean; retry: () => void } {
  const mine = useMyPanda();
  const pick = mine ? picks.find((item) => item.slug === mine.slug) : undefined;
  const query = useQuery({
    queryKey: ["my-panda", mine?.slug, locale],
    queryFn: async () => {
      const card = await fetchPandaCard(mine!.slug, locale);
      if (!card && forgetMyPanda(mine!.slug)) onLost(locale === "zh" ? mine!.nameZh : mine!.nameEn);
      return card;
    },
    enabled: Boolean(mine) && !pick,
    staleTime: 5 * 60_000,
  });
  const published = pick ?? query.data;

  // The header shows the stored name and photo on every page, so they follow what is published.
  useEffect(() => {
    if (!mine || !published) return;
    const fresh = toMyPanda(published);
    if (JSON.stringify(fresh) !== JSON.stringify(mine)) saveMyPanda(fresh);
  }, [mine, published]);

  return {
    panda: mine ? published ?? rememberedCard(mine, locale) : null,
    failed: Boolean(mine) && !published && query.isError && !query.isFetching,
    retry: () => void query.refetch(),
  };
}
