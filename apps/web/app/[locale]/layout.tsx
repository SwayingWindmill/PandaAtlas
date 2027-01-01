import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import FooterMinimal from "@/components/blocks/marketing/footers/minimal";
import { HtmlLangSync } from "@/components/html-lang-sync";
import { Navbar1 } from "@/components/navbar-1";
import { ScrollPaddingSync } from "@/components/scroll-padding-sync";
import { FindButton } from "@/features/find/find-button";
import { isCommunityIntakeUiEnabled, isNotificationCenterEnabled } from "@/lib/feature-flags";
import { parsePublicLocale, PUBLIC_LOCALES, publicLanguageTag } from "@/lib/locales";
import { QueryProvider } from "@/lib/query/provider";

interface PublicLocaleLayoutProps {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return PUBLIC_LOCALES.map((locale) => ({ locale }));
}

export default async function PublicLocaleLayout({ children, params }: PublicLocaleLayoutProps) {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();
  const languageTag = publicLanguageTag(locale);

  return (
    <div lang={languageTag} className="pa-public-register">
      <HtmlLangSync lang={languageTag} />
      <ScrollPaddingSync />
      <a href="#main-content" className="pa-skip-link">
        {locale === "zh" ? "跳到主要内容" : "Skip to main content"}
      </a>
      <Navbar1
        locale={locale}
        search={<FindButton key={locale} locale={locale} />}
        notificationsEnabled={isNotificationCenterEnabled()}
      />
      <QueryProvider>{children}</QueryProvider>
      <FooterMinimal locale={locale} contributeEnabled={isCommunityIntakeUiEnabled()} />
    </div>
  );
}
