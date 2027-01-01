import { NextRequest, NextResponse } from "next/server";

import { loadFindIndexFromApi } from "@/features/find/load-find-index";

export const dynamic = "force-dynamic";

/** What the search looks through: every panda and the places they live at. */
export async function GET(request: NextRequest) {
  const locale = request.nextUrl.searchParams.get("locale") === "en" ? "en" : "zh";
  try {
    return NextResponse.json(await loadFindIndexFromApi(locale), {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        // It reads the photo of every panda, so the edge keeps it until newer content is published, which empties the edge cache.
        "Cloudflare-CDN-Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json(
      { pandas: [], places: [] },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
