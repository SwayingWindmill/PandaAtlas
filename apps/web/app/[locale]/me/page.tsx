import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MePage } from "@/features/my-pandas/me-page";
import { isCommunityIntakeUiEnabled, isEngagementUiEnabled, isFeedUiEnabled, isNotificationCenterEnabled } from "@/lib/feature-flags";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface LocalizedMePageProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "我的熊猫 | 吱熊猫",
    description: "我的熊猫今天怎么样，还有我认识的、收藏的和见过的熊猫。",
    collections: "我的合集",
    feed: "收藏动态",
    inbox: "通知",
    submissions: "我的投稿",
  },
  en: {
    title: "My Pandas | ZhiPanda",
    description: "How my panda is doing today, and the pandas I know, love and have seen.",
    collections: "My collections",
    feed: "News of my favorites",
    inbox: "Notifications",
    submissions: "My contributions",
  },
} as const;

export async function generateMetadata({ params }: LocalizedMePageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) return {};
  const { title, description } = copy[locale];
  return buildPublicMetadata({ locale, title, description, path: "/me", privatePage: true });
}

export default async function LocalizedMePage({ params }: LocalizedMePageProps) {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();
  const t = copy[locale];
  const links = [
    isEngagementUiEnabled() && { href: `/${locale}/me/collections`, label: t.collections },
    isFeedUiEnabled() && { href: `/${locale}/me/feed`, label: t.feed },
    isNotificationCenterEnabled() && { href: `/${locale}/me/inbox`, label: t.inbox },
    isCommunityIntakeUiEnabled() && { href: `/${locale}/me/submissions`, label: t.submissions },
  ].filter((link) => link !== false);

  return (
    <main id="main-content">
      <MePage locale={locale} links={links} />
    </main>
  );
}
