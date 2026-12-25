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
    title: "收藏与合集 | 吱熊猫",
    description: "整理你喜欢的熊猫，建立自己的私人熊猫合集。",
  },
  en: {
    title: "Favorites & collections | ZhiPanda",
    description: "Organize the pandas you love into private personal collections.",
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
