import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StructuredDataScript } from "@/components/structured-data-script";
import { OpenInAppBar } from "@/features/app-download/open-in-app-bar";
import { buildInstitutionPageViewModel } from "@/features/institutions/institution-page-view-model";
import { loadV2PublicInstitution } from "@/features/public-content/public-v2";
import { loadVisit } from "@/features/visits/load-visit";
import { VisitPage } from "@/features/visits/visit-page";
import { appDownloadLinks } from "@/lib/app-download";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";
import { buildInstitutionStructuredData } from "@/lib/structured-data";
import { readPublicMetadata } from "@/lib/server/public-read";

interface InstitutionRouteProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: InstitutionRouteProps): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = parsePublicLocale(rawLocale);
  const envelope = locale ? await readPublicMetadata(() => loadV2PublicInstitution(slug, locale)) : null;
  if (!locale || !envelope) return {};
  const view = buildInstitutionPageViewModel(envelope.data, locale);
  const fallback = locale === "zh"
    ? `去${view.name}看熊猫：几点开门、谁住在那里、怎么坐车。`
    : `Seeing giant pandas at ${view.name}: opening hours, who lives there, and how to get there.`;
  return buildPublicMetadata({
    locale,
    title: locale === "zh" ? `${view.name} | 吱熊猫` : `${view.name} | ZhiPanda`,
    description: view.summary ?? fallback,
    path: `/institutions/${view.slug}`,
  });
}

export default async function InstitutionRoute({ params }: InstitutionRouteProps) {
  const { locale: rawLocale, slug } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();
  const envelope = await loadV2PublicInstitution(slug, locale);
  if (!envelope) notFound();
  const visit = await loadVisit(envelope.data, slug, locale);
  return (
    <>
      <StructuredDataScript
        testId="institution-structured-data"
        data={buildInstitutionStructuredData({ locale, ...visit.view })}
      />
      <VisitPage locale={locale} visit={visit} path={`/${locale}/institutions/${visit.view.slug}`} />
      <OpenInAppBar
        locale={locale}
        links={appDownloadLinks()}
        message={locale === "zh" ? `去${visit.name}见过熊猫，记进图鉴` : `Seen pandas at ${visit.name}? Add them to your panda book`}
      />
    </>
  );
}
