import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { daysUntilBirthday, fullDate } from "@zhipanda/my-panda";

import { loadNews } from "@/features/news/load-news";
import type { BirthdayFace } from "@/features/news/news-birthdays";
import { NewsPage } from "@/features/news/news-page";
import { loadNamedFaces, plainFace } from "@/features/panda-index/named-faces";
import { loadV2PublicPandaList } from "@/features/public-content/public-v2";
import { parsePublicLocale, type PublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface NewsRouteProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "熊猫近况：谁回国了，谁搬家了 | 吱熊猫",
    description: "最近谁回国、谁搬家、谁在隔离、谁第一次见客，每条都写着出处。",
  },
  en: {
    title: "Panda news: who came home, who moved | ZhiPanda",
    description: "Which giant pandas came home, moved, are in quarantine or met visitors for the first time, each with its source.",
  },
} as const;

/** The page can be a week old in the cache, and it still has to have six birthdays to show then. */
const BIRTHDAYS_SENT = 30;

async function nextBirthdays(locale: PublicLocale, now: Date): Promise<BirthdayFace[]> {
  const { pandas } = await loadV2PublicPandaList();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const next = pandas
    .flatMap((panda) => {
      const birthDate = panda.status === "alive" ? fullDate(panda.birth_date) : null;
      return birthDate ? [{ panda, birthDate, left: daysUntilBirthday(birthDate, today) }] : [];
    })
    .sort((left, right) => left.left - right.left)
    .slice(0, BIRTHDAYS_SENT);
  const faces = await loadNamedFaces(next.map(({ panda }) => panda), locale);
  return next.map(({ panda, birthDate }) => ({ ...plainFace(faces.get(panda.id)!), birthDate }));
}

export async function generateMetadata({ params }: NewsRouteProps): Promise<Metadata> {
  const locale = parsePublicLocale((await params).locale);
  return locale ? buildPublicMetadata({ locale, ...copy[locale], path: "/news" }) : {};
}

export default async function NewsRoute({ params }: NewsRouteProps) {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) notFound();
  const now = new Date();
  const [news, birthdays] = await Promise.all([loadNews(locale, now), nextBirthdays(locale, now)]);
  return <NewsPage locale={locale} news={news} birthdays={birthdays} today={now.toISOString().slice(0, 10)} />;
}
