import "server-only";

import { fame, loadNamedFaces, plainFace } from "@/features/panda-index/named-faces";
import { pandaHomes, placeName, type IndexPanda } from "@/features/panda-index/panda-index";
import { loadV2PublicPandaList, loadV2PublicPlaceList } from "@/features/public-content/public-v2";
import { largePhotoAmong } from "@/features/portraits/large-photo";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";
import type { PublicPlaceSummary } from "@/lib/types";

import { findMoves, onChinaMap, type MapFace, type MapHome, type MoveEnd, type PandaMapData } from "./panda-map";
import { placeWords } from "./place-names";

const SHOWN = 5;

export async function loadPandaMap(locale: PublicLocale, now: Date): Promise<PandaMapData> {
  const [{ pandas }, { places }, events] = await Promise.all([
    loadV2PublicPandaList(),
    loadV2PublicPlaceList(),
    settlePublicRead(createServerV2Client().GET("/api/v2/life-events")),
  ]);
  const { moves, thisYear } = findMoves(requirePublicCollection(events).items, now.toISOString().slice(0, 10));
  const placeAt = new Map(places.map((place) => [place.canonical_slug, place]));
  const placeById = new Map(places.map((place) => [place.id, place]));
  const pandaById = new Map(pandas.map((panda) => [panda.id, panda]));
  const homes = pandaHomes(pandas, places, locale);
  const movers = moves.flatMap((move) => move.pandaIds.flatMap((id) => pandaById.get(id) ?? []));
  const faces = await loadNamedFaces([...new Set([...homes.flatMap((home) => home.pandas), ...movers])], locale);

  const faceOf = (panda: IndexPanda): MapFace => plainFace(faces.get(panda.id)!);
  const rank = (panda: IndexPanda) => fame(panda.slug, Boolean(faces.get(panda.id)?.photo));
  const country = new Intl.DisplayNames([locale === "zh" ? "zh-CN" : "en"], { type: "region" });
  const endOf = (place: PublicPlaceSummary | undefined): MoveEnd | null => {
    if (!place?.position || place.place_type === "coarse_location") return null;
    const { name } = placeWords(place.canonical_slug, placeName(place, locale), locale);
    const near = onChinaMap(place.country_code);
    const land = near || !place.country_code ? null : country.of(place.country_code) ?? null;
    return {
      name: !land || name.startsWith(land) ? name : locale === "zh" ? `${land}${name}` : `${name}, ${land}`,
      position: place.position,
      near,
    };
  };

  return {
    homes: homes.flatMap((home): MapHome[] => {
      if (!home.position) return [];
      const known = [...home.pandas].sort((left, right) => rank(left) - rank(right));
      const lead = largePhotoAmong(known.map((panda) => faces.get(panda.id)), locale);
      const leading = known.find((panda) => panda.slug === lead?.slug);
      return [{
        slug: home.slug,
        ...placeWords(home.slug, home.name, locale),
        position: home.position,
        timeZone: home.timeZone,
        near: onChinaMap(placeAt.get(home.slug)?.country_code),
        count: home.pandas.length,
        // The panda of the large photo comes first beside it too.
        residents: [...new Set(leading ? [leading, ...known] : known)].slice(0, SHOWN).map(faceOf),
        lead,
      }];
    }),
    moves: moves.flatMap((move) => {
      const to = endOf(placeById.get(move.to));
      const travellers = move.pandaIds.flatMap((id) => pandaById.get(id) ?? []).map(faceOf);
      return to && travellers.length ? [{ on: move.on, pandas: travellers, from: endOf(placeById.get(move.from ?? "")), to }] : [];
    }),
    thisYear,
  };
}
