import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { buildGamePandas } from "@/features/games/game-panda";
import { PandaBookPage } from "@/features/my-pandas/panda-book-page";
import { loadV2PandaCovers, loadV2PublicPandaList, pandaCoverMedia } from "@/features/public-content/public-v2";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

const PANDA_COVERS_BATCH_SIZE = 50;

async function loadAllPandaCovers(pandaIds: readonly string[]) {
  const uniqueIds = [...new Set(pandaIds)];
  const batches: string[][] = [];
  for (let index = 0; index < uniqueIds.length; index += PANDA_COVERS_BATCH_SIZE) {
    batches.push(uniqueIds.slice(index, index + PANDA_COVERS_BATCH_SIZE));
  }
  const results = await Promise.allSettled(batches.map((batch) => loadV2PandaCovers(batch)));
  const merged = new Map<string, Awaited<ReturnType<typeof loadV2PandaCovers>> extends Map<string, infer V> ? V : never>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const [pandaId, asset] of result.value) merged.set(pandaId, asset);
  }
  return merged;
}

interface PandaBookRouteProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "熊猫图鉴 | 我的熊猫 | 吱熊猫",
    description: "在小游戏里认识的熊猫都收在这里，只记录你自己的进度。",
  },
  en: {
    title: "Panda book | My Pandas | ZhiPanda",
    description: "The pandas you have met in the games, with your own progress only.",
  },
} as const;

export async function generateMetadata({ params }: PandaBookRouteProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) return {};
  const t = copy[locale];
  return buildPublicMetadata({
    locale,
    title: t.title,
    description: t.description,
    path: "/me/panda-book",
    privatePage: true,
  });
}

export default async function PandaBookRoute({ params }: PandaBookRouteProps) {
  const { locale: rawLocale } = await params;
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();
  const { pandas: list } = await loadV2PublicPandaList();
  const covers = await loadAllPandaCovers(list.map((panda) => panda.id));
  const pandas = buildGamePandas(list, locale).map((panda) => {
    const asset = covers.get(panda.id);
    const cover = asset ? pandaCoverMedia(asset, panda.imageAlt, locale) : null;
    return {
      id: panda.id,
      name: panda.name,
      alternateName: panda.alternateName,
      href: `/${locale}/pandas/${panda.slug}`,
      imageUrl: cover?.src ?? panda.imageUrl,
      imageAlt: cover?.alt ?? panda.imageAlt,
    };
  });

  return (
    <>
      <main id="main-content" className="bg-[var(--bg)] text-[var(--fg)]">
        <div className="pa-shell">
          <PandaBookPage locale={locale} pandas={pandas} />
        </div>
      </main>
    </>
  );
}
