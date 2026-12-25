import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MemoriesPage } from "@/features/my-pandas/memories-page";
import { loadV2PublicPandaList, loadV2PublicPlaceList } from "@/features/public-content/public-v2";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface MemoriesPageProps {
  params: Promise<{ locale: string }>;
}

const metadataCopy = {
  zh: {
    title: "去过和见过 | 吱熊猫",
    description: "你去过的熊猫的家，还有亲眼见过的熊猫。",
  },
  en: {
    title: "Visited and seen | ZhiPanda",
    description: "The panda homes you have visited and the pandas you have seen in person.",
  },
} as const;

export async function generateMetadata({ params }: MemoriesPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) return {};
  const t = metadataCopy[locale];
  return buildPublicMetadata({
    locale,
    title: t.title,
    description: t.description,
    path: "/me/memories",
    privatePage: true,
  });
}

export default async function MemoriesRoute({ params }: MemoriesPageProps) {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();

  const [pandaList, placeList] = await Promise.all([
    loadV2PublicPandaList(),
    loadV2PublicPlaceList(),
  ]);
  const pandas = pandaList.pandas.map((panda) => ({
    id: panda.id,
    name: locale === "zh" ? panda.name_zh : panda.name_en ?? panda.name_zh,
    href: `/${locale}/pandas/${panda.slug}`,
  }));
  const places = placeList.places.map((place) => ({
    id: place.id,
    name: place.names.find((name) => name.language === (locale === "zh" ? "zh-Hans" : "en"))?.value
      ?? place.names[0]?.value
      ?? place.canonical_slug,
    href: `/${locale}/places/${place.canonical_slug}`,
  }));

  return (
    <main id="main-content">
      <MemoriesPage locale={locale} pandas={pandas} places={places} />
    </main>
  );
}
