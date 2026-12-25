import { NextResponse, type NextRequest } from "next/server";

import { buildPandaCard } from "@/features/my-panda/panda-card";
import { lifeStatusDoubt } from "@/features/profile/panda-profile";
import { loadPandaRecord } from "@/features/profile/load-panda-profile";
import { BIRTH_DATE_FIELD_KEYS, pandaStatus, textFact } from "@/features/public-content/public-v2-hydration";
import { loadV2PandaCovers, loadV2PublicAtlasDataset, pandaCoverMedia } from "@/features/public-content/public-v2";

export const dynamic = "force-dynamic";

interface MyPandaRouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(request: NextRequest, { params }: MyPandaRouteContext) {
  const { slug } = await params;
  const locale = request.nextUrl.searchParams.get("locale") === "en" ? "en" : "zh";
  try {
    const [{ data }, record] = await Promise.all([loadV2PublicAtlasDataset(locale), loadPandaRecord(slug)]);
    const listed = data.pandas.find((item) => item.id === record?.pandaId);
    if (!record || !listed) return NextResponse.json({ code: "panda.notFound" }, { status: 404 });
    const panda = { ...listed, status: pandaStatus(record), birth_date: textFact(record, BIRTH_DATE_FIELD_KEYS) };
    const cover = (await loadV2PandaCovers([panda.id])).get(panda.id);
    const card = buildPandaCard(panda, data, locale);
    return NextResponse.json(
      { ...card, statusDoubt: lifeStatusDoubt(record), photo: cover ? pandaCoverMedia(cover, card.name, locale) : null },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } },
    );
  } catch {
    return NextResponse.json({ code: "panda.unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
