import { NextResponse } from "next/server";

import type { BirthdayPhotos } from "@/features/birthdays/birthday-page";
import { birthdaysByDay, parseDayKey } from "@/features/birthdays/birthdays";
import { HOME_PICKS } from "@/features/home/home-picks";
import { loadV2PandaCovers, loadV2PublicPandaList } from "@/features/public-content/public-v2";

export const dynamic = "force-dynamic";

/**
 * The photos of the pandas born on one day of the year, by slug.
 * The day is a visitor's birthday: it is a query parameter because the Worker's logs keep the path but redact the query.
 */
export async function GET(request: Request) {
  const day = new URL(request.url).searchParams.get("day") ?? "";
  if (!parseDayKey(day)) return NextResponse.json({ code: "birthday.notFound" }, { status: 404 });
  try {
    const { pandas } = await loadV2PublicPandaList();
    const slugs = new Set(birthdaysByDay(pandas, "zh")[day]?.map((panda) => panda.slug));
    const born = pandas.filter((panda) => slugs.has(panda.slug));
    const covers = await loadV2PandaCovers(born.map((panda) => panda.id));
    const photos: BirthdayPhotos = {};
    for (const panda of born) {
      const cover = covers.get(panda.id);
      if (!cover?.url) continue;
      // A curated crop belongs to one photo, so it only applies where that photo is the cover.
      const pick = HOME_PICKS.find((item) => item.slug === panda.slug && !item.photoId);
      photos[panda.slug] = {
        src: cover.url,
        focus: pick?.focus ?? null,
        onChoiceOnly: /pandapia/i.test(cover.credit ?? ""),
      };
    }
    return NextResponse.json(photos, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } });
  } catch {
    return NextResponse.json({ code: "birthday.unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
