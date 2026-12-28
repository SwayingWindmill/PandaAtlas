import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { loadPandaMap } from "@/features/map/load-panda-map";
import { MapPage } from "@/features/map/map-page";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface LocalizedMapPageProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "熊猫地图 | 吱熊猫",
    description: "在白天黑夜的地图上看熊猫都住在哪里，今年谁搬了家，离你最近的熊猫有多远。",
  },
  en: {
    title: "Panda map | ZhiPanda",
    description: "See where giant pandas live on a map of day and night, which of them moved this year, and how far the nearest one is.",
  },
} as const;

export async function generateMetadata({ params }: LocalizedMapPageProps): Promise<Metadata> {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) return {};
  return buildPublicMetadata({ locale, ...copy[locale], path: "/map" });
}

export default async function LocalizedMapPage({ params }: LocalizedMapPageProps) {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) notFound();
  return (
    <main id="main-content">
      <MapPage locale={locale} data={await loadPandaMap(locale, new Date())} />
    </main>
  );
}
