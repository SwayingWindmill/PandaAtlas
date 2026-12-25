import { NextResponse, type NextRequest } from "next/server";

import { HOME_PICKS } from "@/features/home/home-picks";
import { MAX_FACES, type PandaFaceCard } from "@/features/my-pandas/panda-face-card";
import { loadPandaRecord, loadPickPhoto } from "@/features/profile/load-panda-profile";
import { loadV2PandaCovers, loadV2PublicPandaList } from "@/features/public-content/public-v2";
import { BIRTH_DATE_FIELD_KEYS, pandaStatus, textFact } from "@/features/public-content/public-v2-hydration";
import { fullDate } from "@/lib/my-panda/panda-day";

export const dynamic = "force-dynamic";

/** The birthday of a living panda. Many are only in the panda's own record, which the list does not have. */
async function birthdayOf(panda: { id: string; status: string; birth_date: string | null }): Promise<string | null> {
  const listed = fullDate(panda.birth_date);
  if (panda.status === "alive" && listed) return listed;
  const record = await loadPandaRecord(panda.id);
  return record && pandaStatus(record) === "alive" ? fullDate(textFact(record, BIRTH_DATE_FIELD_KEYS)) : null;
}

/** Name, face and birthday of the pandas a visitor keeps, in the order asked. Those no longer published are left out. */
export async function GET(request: NextRequest) {
  const ids = [...new Set((request.nextUrl.searchParams.get("ids") ?? "").split(","))].filter((id) => /^[a-z0-9-]{1,120}$/u.test(id));
  const withBirthdays = request.nextUrl.searchParams.get("birthdays") === "1";
  const locale = request.nextUrl.searchParams.get("locale") === "en" ? "en" : "zh";
  if (!ids.length || ids.length > MAX_FACES) return NextResponse.json({ code: "faces.invalid" }, { status: 400 });
  try {
    const { pandas } = await loadV2PublicPandaList();
    // Older visits were kept under a slug instead of the ID.
    const found = new Map(ids.flatMap((id) => {
      const panda = pandas.find((item) => item.id === id || item.slug === id || item.legacy_slugs.includes(id));
      return panda ? [[panda.id, panda]] : [];
    }));
    const covers = await loadV2PandaCovers([...found.keys()]);
    // One record that cannot be read costs its birthday, not the whole page; the answer is then not kept.
    let complete = true;
    const faces = await Promise.all([...found.values()].map(async (panda): Promise<PandaFaceCard> => {
      const pick = HOME_PICKS.find((item) => item.slug === panda.slug);
      const picked = await loadPickPhoto(panda.slug);
      return {
        id: panda.id,
        slug: panda.slug,
        name: locale === "zh" ? panda.name_zh : panda.name_en ?? panda.name_zh,
        photo: (picked ?? covers.get(panda.id))?.url ?? null,
        focus: picked || !pick?.photoId ? pick?.focus ?? null : null,
        birthDate: withBirthdays ? await birthdayOf(panda).catch(() => {
          complete = false;
          return null;
        }) : null,
      };
    }));
    return NextResponse.json({ faces }, { headers: { "Cache-Control": complete ? "private, max-age=300" : "private, no-store" } });
  } catch {
    return NextResponse.json({ code: "faces.unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
