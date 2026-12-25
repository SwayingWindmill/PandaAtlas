import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BirthdayPage } from "@/features/birthdays/birthday-page";
import { birthdaysByDay } from "@/features/birthdays/birthdays";
import { loadV2PublicPandaList } from "@/features/public-content/public-v2";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface BirthdaysPageProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "哪只熊猫和你同一天生日？ | 吱熊猫",
    description: "选你的生日，看看哪只熊猫和你同一天出生，再看接下来谁过生日。",
  },
  en: {
    title: "Which panda shares your birthday? | ZhiPanda",
    description: "Choose your birthday, meet the pandas born on the same day, and see whose birthday is next.",
  },
} as const;

export async function generateMetadata({ params }: BirthdaysPageProps): Promise<Metadata> {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) return {};
  const t = copy[locale];
  return buildPublicMetadata({ locale, title: t.title, description: t.description, path: "/birthdays" });
}

export default async function BirthdaysPage({ params }: BirthdaysPageProps) {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) notFound();
  const { pandas } = await loadV2PublicPandaList();
  return (
    <main id="main-content">
      <BirthdayPage locale={locale} birthdays={birthdaysByDay(pandas, locale)} />
    </main>
  );
}
