import { NextResponse, type NextRequest } from "next/server";

import { BIRTH_DATE_FIELD_KEYS, birthDateDoubt, lifeStatusDoubt, pandaStatus, recordedHomeLine, textFact } from "@zhipanda/my-panda";
import { buildPandaCard } from "@/features/my-panda/panda-card";
import { withPhoto } from "@/features/my-panda/panda-card-photo";
import { loadPandaRecord, loadPickPhoto, loadRecordedHome } from "@/features/profile/load-panda-profile";
import { loadV2PandaCovers, loadV2PublicAtlasDataset } from "@/features/public-content/public-v2";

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
    const panda = { ...listed, status: pandaStatus(record), birth_date: birthDateDoubt(record) ? null : textFact(record, BIRTH_DATE_FIELD_KEYS) };
    const card = buildPandaCard(panda, data, locale);
    const [photo, recorded] = await Promise.all([
      loadPickPhoto(panda.slug).then(async (photo) => photo ?? (await loadV2PandaCovers([panda.id])).get(panda.id)),
      card.status === "alive" && !card.placeName ? loadRecordedHome(slug, locale) : null,
    ]);
    return NextResponse.json(
      { ...withPhoto(card, photo, locale), statusDoubt: lifeStatusDoubt(record), lastRecordLine: recorded && !recorded.doubt ? recordedHomeLine(recorded, locale) : null },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } },
    );
  } catch {
    return NextResponse.json({ code: "panda.unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
