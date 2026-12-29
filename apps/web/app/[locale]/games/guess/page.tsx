import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FaceGame } from "@/features/games/face-game";
import { loadAskedPandas } from "@/features/games/load-asked";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface FacesPageProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "认脸：你认得几张熊猫脸？ | 吱熊猫",
    description: "看照片、看眼圈、看小时候，认出它是哪只熊猫。五题一轮，认错的过两天再来考你。",
  },
  en: {
    title: "How many panda faces do you know? | ZhiPanda",
    description: "Tell pandas apart by their faces, their eye patches and the cubs they were. Five questions a round, and the ones you miss come back two days later.",
  },
} as const;

export async function generateMetadata({ params }: FacesPageProps): Promise<Metadata> {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) return {};
  const t = copy[locale];
  return buildPublicMetadata({ locale, title: t.title, description: t.description, path: "/games/guess" });
}

export default async function FacesPage({ params }: FacesPageProps) {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) notFound();
  return (
    <main id="main-content">
      <FaceGame pandas={await loadAskedPandas(locale)} locale={locale} />
    </main>
  );
}
