import "server-only";

import { HOME_PICKS } from "@zhipanda/my-panda";
import { FACES, faceFocus } from "@zhipanda/my-panda/photos";

import { loadIndexFaces, type IndexFace } from "@/features/panda-index/load-index-faces";
import { indexName, pandaHomes, placeName, type IndexPanda } from "@/features/panda-index/panda-index";
import { loadV2PublicPandaList, loadV2PublicPlaceList } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";
import type { PublicPlaceSummary } from "@/lib/types";

import { findMoves, onChinaMap, type MapFace, type MapHome, type MoveEnd, type PandaMapData } from "./panda-map";
import { placeWords } from "./place-names";

const SHOWN = 5;

/** Best known first: the pandas of the home page, then those with a clear face, then any with a photo. */
function fame({ slug }: IndexPanda, face: IndexFace | undefined): number {
  if (HOME_PICKS.some((pick) => pick.slug === slug)) return 0;
  if (!face?.photo) return 4;
  return FACES[slug]?.clear ? 1 : FACES[slug] ? 2 : 3;
}

/** Commercial use of Pandapia photos is not confirmed yet (issue #961), so none is shown large. */
const large = (face: IndexFace | undefined) => face?.photo && !/pandapia/iu.test(face.credit ?? "");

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
  const faces = await loadIndexFaces([...new Set([...homes.flatMap((home) => home.pandas), ...movers])]);

  const faceOf = (panda: IndexPanda): MapFace => {
    const face = faces.get(panda.id);
    const photo = face?.photo ?? null;
    return { slug: panda.slug, name: indexName(panda, locale), photo, focus: face?.focus ?? (photo ? faceFocus(panda.slug, photo) : null) };
  };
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
      const known = [...home.pandas].sort((left, right) => fame(left, faces.get(left.id)) - fame(right, faces.get(right.id)));
      const lead = known.find((panda) => large(faces.get(panda.id)));
      const leadFace = lead && faceOf(lead);
      return [{
        slug: home.slug,
        ...placeWords(home.slug, home.name, locale),
        position: home.position,
        timeZone: home.timeZone,
        near: onChinaMap(placeAt.get(home.slug)?.country_code),
        count: home.pandas.length,
        // The panda of the large photo comes first beside it too.
        residents: [...new Set(lead ? [lead, ...known] : known)].slice(0, SHOWN).map(faceOf),
        lead: leadFace?.photo ? { ...leadFace, photo: leadFace.photo, credit: faces.get(lead!.id)?.credit ?? null } : null,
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
