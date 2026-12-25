import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CollectionsPage } from "@/features/my-pandas/collections-page";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface CollectionsPageProps {
  params: Promise<{ locale: string }>;
}

const metadataCopy = {
  zh: {
    title: "我的合集 | 吱熊猫",
    description: "把收藏的熊猫分成几组。只有你自己看得到。",
  },
  en: {
    title: "My collections | ZhiPanda",
    description: "Sort your favorites into groups. Only you can see them.",
  },
} as const;

export async function generateMetadata({ params }: CollectionsPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) return {};
  const t = metadataCopy[locale];
  return buildPublicMetadata({
    locale,
    title: t.title,
    description: t.description,
    path: "/me/collections",
    privatePage: true,
  });
}

export default async function CollectionsRoute({ params }: CollectionsPageProps) {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();

  return (
    <main id="main-content">
      <CollectionsPage locale={locale} />
    </main>
  );
}
