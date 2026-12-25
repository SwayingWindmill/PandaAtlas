import type { Metadata, Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { OpenInAppBar } from "@/features/app-download/open-in-app-bar";
import { loadPublicPandaActivity } from "@/features/feed/feed-api";
import { appDownloadLinks } from "@/lib/app-download";
import { readPublicMetadata } from "@/lib/server/public-read";
import { loadPandaProfile } from "@/features/profile/load-panda-profile";
import { PandaProfilePage } from "@/features/profile/panda-profile-page";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";
import {
  localizedPublicDestination,
  type PublicSearchParams,
} from "@/lib/public-redirects";

interface LocalizedPandaPageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<PublicSearchParams>;
}

export async function generateMetadata({ params }: LocalizedPandaPageProps): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = parsePublicLocale(rawLocale);
  const profile = locale ? await readPublicMetadata(() => loadPandaProfile(slug, locale)) : null;
  if (!locale || !profile) return {};

  const { name } = profile;
  const cover = profile.photos[0];
  return buildPublicMetadata({
    locale,
    title: locale === "zh" ? `${name}｜它今天多大、住在哪、家人是谁｜吱熊猫` : `${name} | Age today, home and family | ZhiPanda`,
    description: locale === "zh"
      ? `看看${name}的照片，它来到世上多少天、住在哪里、经历过什么，还有它的爸爸妈妈和兄弟姐妹。`
      : `Photos of ${name}, how old it is today, where it lives, what it has been through and who its family is.`,
    path: `/pandas/${profile.slug}`,
    image: cover ? { url: cover.src, alt: name } : null,
  });
}

export default async function LocalizedPandaPage({ params, searchParams }: LocalizedPandaPageProps) {
  const [{ locale: rawLocale, slug }, query] = await Promise.all([params, searchParams]);
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();

  // The API resolves canonical slugs, legacy slugs and panda IDs; redirect to the canonical URL.
  const profile = await loadPandaProfile(slug, locale);
  if (!profile) notFound();
  if (slug !== profile.slug) {
    permanentRedirect(localizedPublicDestination(locale, `/pandas/${profile.slug}`, query) as Route);
  }

  const rawActivityCursor = query.activity_cursor;
  const activityCursor = Array.isArray(rawActivityCursor)
    ? rawActivityCursor[0]
    : rawActivityCursor;
  const activityResult = await loadPublicPandaActivity(profile.id, activityCursor);

  return (
    <>
      <PandaProfilePage
        locale={locale}
        profile={profile}
        activity={activityResult.state === "ready" ? activityResult.page : undefined}
        activityUnavailable={activityResult.state === "unavailable"}
      />
      <OpenInAppBar
        locale={locale}
        links={appDownloadLinks()}
        message={locale === "zh" ? `关注${profile.name}，收到它的新动态` : `Follow ${profile.name} for updates`}
      />
    </>
  );
}
