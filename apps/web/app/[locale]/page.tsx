import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HomePage } from "@/features/home/home-page";
import { HOME_PICKS } from "@/features/home/home-picks";
import { buildHomeViewModel, homePickCandidates } from "@/features/home/home-view-model";
import { loadV2PandaCovers, loadV2PublicAtlasDataset } from "@/features/public-content/public-v2";
import { loadPandaPhoto } from "@/features/profile/load-panda-profile";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface LocalizedHomePageProps {
  params: Promise<{ locale: string }>;
}

const metadataCopy = {
  zh: {
    title: "吱熊猫｜哪只是你的熊猫？",
    description: "选一只你的熊猫，看它今天几岁、几点、大概在干什么，再认识它的家人和朋友。",
  },
  en: {
    title: "ZhiPanda | Which panda is yours?",
    description: "Choose your panda and see how old it is today, what time it is there and what it is probably doing.",
  },
} as const;

export async function generateMetadata({ params }: LocalizedHomePageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) return {};
  const t = metadataCopy[locale];
  return buildPublicMetadata({ locale, title: t.title, description: t.description });
}

export default async function LocalizedHomePage({ params }: LocalizedHomePageProps) {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();

  const { data } = await loadV2PublicAtlasDataset(locale);
  const candidates = homePickCandidates(data.pandas);
  const [covers, ...picked] = await Promise.all([
    loadV2PandaCovers(candidates.map((panda) => panda.id)),
    ...HOME_PICKS.filter((pick) => pick.photoId && candidates.some((panda) => panda.slug === pick.slug))
      .map((pick) => loadPandaPhoto(pick.slug, pick.photoId!)),
  ]);
  const photos = new Map([...covers, ...picked.flatMap((photo) => (photo?.panda_id ? [[photo.panda_id, photo] as const] : []))]);
  const model = buildHomeViewModel(data, photos, locale, new Date());

  return (
    <main id="main-content" data-testid="localized-home-page">
      <HomePage locale={locale} model={model} />
    </main>
  );
}
