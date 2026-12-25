import type { PublicLocale } from "@/lib/locales";
import { publicPageUrl, type StructuredData } from "@/lib/structured-data";

interface PandaStructuredDataInput {
  locale: PublicLocale;
  stableId: string;
  canonicalSlug: string;
  displayName: string;
  alternateNames: readonly string[];
  coverImageUrl?: string | null;
}

export function buildPandaStructuredData({
  locale,
  stableId,
  canonicalSlug,
  displayName,
  alternateNames,
  coverImageUrl,
}: PandaStructuredDataInput): StructuredData {
  const url = publicPageUrl(locale, `/pandas/${canonicalSlug}`);

  return {
    "@context": "https://schema.org",
    "@type": "Thing",
    "@id": `${url}#panda`,
    url,
    mainEntityOfPage: url,
    identifier: {
      "@type": "PropertyValue",
      propertyID: "ZhiPanda stable panda ID",
      value: stableId,
    },
    name: displayName,
    ...(alternateNames.length ? { alternateName: alternateNames } : {}),
    ...(coverImageUrl ? { image: coverImageUrl } : {}),
    inLanguage: locale === "zh" ? "zh-CN" : "en",
  };
}
