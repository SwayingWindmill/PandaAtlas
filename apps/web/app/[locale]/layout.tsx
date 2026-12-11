import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import FooterMinimal from "@/components/blocks/marketing/footers/minimal";
import { Navbar1 } from "@/components/navbar-1";
import { ScrollPaddingSync } from "@/components/scroll-padding-sync";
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

  return (
    <div lang={publicLanguageTag(locale)} className="pa-public-register">
      <ScrollPaddingSync />
      <a href="#main-content" className="pa-skip-link">
        {locale === "zh" ? "跳到主要内容" : "Skip to main content"}
      </a>
      <Navbar1
        locale={locale}
        notificationsEnabled={isNotificationCenterEnabled()}
      />
      <QueryProvider>{children}</QueryProvider>
      <FooterMinimal locale={locale} contributeEnabled={isCommunityIntakeUiEnabled()} />
    </div>
  );
}
