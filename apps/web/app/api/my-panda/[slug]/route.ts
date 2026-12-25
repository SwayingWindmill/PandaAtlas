import { NextResponse, type NextRequest } from "next/server";

import { buildPandaCard } from "@/features/my-panda/panda-card";
import { loadV2PandaCovers, loadV2PublicAtlasDataset, pandaCoverMedia } from "@/features/public-content/public-v2";

export const dynamic = "force-dynamic";

interface MyPandaRouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(request: NextRequest, { params }: MyPandaRouteContext) {
  const { slug } = await params;
  const locale = request.nextUrl.searchParams.get("locale") === "en" ? "en" : "zh";
  try {
    const { data } = await loadV2PublicAtlasDataset(locale);
    const panda = data.pandas.find((item) => item.slug === slug)
      ?? data.pandas.find((item) => item.identity?.legacy_slugs.some((legacy) => legacy.value === slug));
    if (!panda) return NextResponse.json({ code: "panda.notFound" }, { status: 404 });
    const cover = (await loadV2PandaCovers([panda.id])).get(panda.id);
    const card = buildPandaCard(panda, data, locale);
    return NextResponse.json(
      { ...card, photo: cover ? pandaCoverMedia(cover, card.name, locale) : null },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } },
    );
  } catch {
    return NextResponse.json({ code: "panda.unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
