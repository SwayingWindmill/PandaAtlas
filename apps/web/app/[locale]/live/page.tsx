import { FEEDS } from "@zhipanda/my-panda/live";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LivePage } from "@/features/live/live-page";
import { loadNamedFaces, plainFace } from "@/features/panda-index/named-faces";
import { loadV2PublicPandaList } from "@/features/public-content/public-v2";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface LiveRouteProps {
  params: Promise<{ locale: string }>;
}

const copy = {
  zh: {
    title: "熊猫直播，现在能看谁 | 吱熊猫",
    description: "成都、卧龙、华盛顿、圣地亚哥和亚特兰大的官方熊猫直播，哪一路正开着，北京时间几点开。",
  },
  en: {
    title: "Panda live cams: who is on now | ZhiPanda",
    description: "The official panda cams of Chengdu, Wolong, Washington, San Diego and Atlanta, and which of them are live right now.",
  },
} as const;

export async function generateMetadata({ params }: LiveRouteProps): Promise<Metadata> {
  const locale = parsePublicLocale((await params).locale);
  return locale ? buildPublicMetadata({ locale, ...copy[locale], path: "/live" }) : {};
}

export default async function LiveRoute({ params }: LiveRouteProps) {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) notFound();
  const { pandas } = await loadV2PublicPandaList();
  const shown = new Set(FEEDS.map((feed) => feed.face));
  const faces = await loadNamedFaces(pandas.filter((panda) => shown.has(panda.slug)), locale);
  return <LivePage locale={locale} faces={Object.fromEntries([...faces.values()].map((face) => [face.slug, plainFace(face)]))} />;
}
