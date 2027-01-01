import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { findCopy } from "@/features/find/find-copy";
import { FindPage } from "@/features/find/find-page";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface SearchPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const queryOf = ({ q }: Record<string, string | string[] | undefined>) => (Array.isArray(q) ? q[0] : q)?.trim() ?? "";

export async function generateMetadata({ params, searchParams }: SearchPageProps): Promise<Metadata> {
  const [{ locale: rawLocale }, search] = await Promise.all([params, searchParams]);
  const locale = parsePublicLocale(rawLocale);
  if (!locale) return {};
  const { title, description } = findCopy[locale];
  return buildPublicMetadata({
    locale,
    title: locale === "zh" ? `${title} | 吱熊猫` : `${title} | ZhiPanda`,
    description,
    path: "/search",
    // What was asked for is not a page of its own to index.
    privatePage: Boolean(queryOf(search)),
  });
}

/** The search of the header as a page, for links and bookmarks. */
export default async function SearchPage({ params, searchParams }: SearchPageProps) {
  const [{ locale: rawLocale }, search] = await Promise.all([params, searchParams]);
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();
  return <FindPage locale={locale} query={queryOf(search)} />;
}
