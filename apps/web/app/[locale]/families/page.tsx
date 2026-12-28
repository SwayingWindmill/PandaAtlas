import type { Metadata, Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { FamilyPage } from "@/features/families/family-page";
import { loadFamilyTree } from "@/features/families/load-family-tree";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface FamiliesPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const START = "he-hua-chengdu";

const copy = {
  zh: {
    title: "熊猫家谱 | 吱熊猫",
    description: "点一只熊猫，看它的爸爸妈妈、兄弟姐妹和孩子。再选两只，看看它们之间隔着几只。",
  },
  en: {
    title: "Panda family tree | ZhiPanda",
    description: "Pick a panda to see its parents, siblings and cubs. Pick two to see how many pandas stand between them.",
  },
} as const;

export async function generateMetadata({ params }: Pick<FamiliesPageProps, "params">): Promise<Metadata> {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) return {};
  const t = copy[locale];
  return buildPublicMetadata({ locale, title: t.title, description: t.description, path: "/families" });
}

export default async function FamiliesPage({ params, searchParams }: FamiliesPageProps) {
  const [{ locale: rawLocale }, query] = await Promise.all([params, searchParams]);
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();
  const { pandas, slugOf, credits } = await loadFamilyTree(locale);
  if (!pandas.length) notFound();

  const asked = [query.focus].flat()[0];
  const focus = asked ? slugOf.get(asked) : undefined;
  // Links from before 2026-12 also said view=lineage and how many generations to draw.
  if (asked !== focus || Object.keys(query).some((key) => key !== "focus")) {
    permanentRedirect(`/${locale}/families${focus ? `?focus=${focus}` : ""}` as Route);
  }
  const start = focus ?? slugOf.get(START) ?? (pandas.find((panda) => panda.father ?? panda.mother) ?? pandas[0]!).slug;
  return (
    <main id="main-content">
      <FamilyPage key={start} locale={locale} pandas={pandas} start={start} eimeiCredit={credits.get("eimei-shirahama") ?? null} />
    </main>
  );
}
