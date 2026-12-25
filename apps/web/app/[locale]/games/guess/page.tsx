import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FaceGame } from "@/features/games/face-game";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface FacesPageProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "认脸：你认得几张熊猫脸？ | 吱熊猫",
    description: "看照片认熊猫，五张一轮。没认出来的，第二天会再来考你。",
  },
  en: {
    title: "How many panda faces do you know? | ZhiPanda",
    description: "Name the panda in the photo, five faces a round. The ones you miss come back the next day.",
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
      <FaceGame locale={locale} />
    </main>
  );
}
