import "server-only";

import { cache } from "react";

import { loadNamedFaces, plainFace, type CreditedFace } from "@/features/panda-index/named-faces";
import { indexName, placeName } from "@/features/panda-index/panda-index";
import { placeWords } from "@/features/map/place-names";
import { largePhotoAmong } from "@/features/portraits/large-photo";
import { loadV2PublicPandaList, loadV2PublicPlaceList } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";

import { daysBetween, eventsBehind, groupEvents, kindsOf, typeAmong, untoldEvents, type LifeEvent, type News, type NewsEntry } from "./news";
import { newsCopy } from "./news-copy";

/** How far back the bare facts of life go. */
const MONTHS_BACK = 12;
const CUB_DAYS = 550;

const loadEntries = cache(async (): Promise<NewsEntry[]> =>
  requirePublicCollection(await settlePublicRead(createServerV2Client().GET("/api/v2/panda-news"))).items);

const loadEvents = cache(async (): Promise<LifeEvent[]> =>
  requirePublicCollection(await settlePublicRead(createServerV2Client().GET("/api/v2/life-events"))).items);

async function loadSource(sourceId: string): Promise<News["source"]> {
  // Without its source an entry still tells the truth, so one that cannot be read leaves only the link out.
  const { data } = await settlePublicRead(createServerV2Client().GET("/api/v2/evidence/{sourceId}", { params: { path: { sourceId } } }), { mark: false })
    .catch(() => ({ data: undefined }));
  const source = data?.source;
  return source?.url && source.publisher ? { url: source.url, publisher: source.publisher } : null;
}

/** The first of them with a photo that can be shown large. */
function stillOf(faces: ReadonlyArray<CreditedFace | undefined>, locale: PublicLocale): News["still"] {
  const face = largePhotoAmong(faces, locale);
  return face ? { url: face.photo, name: face.name, credit: face.credit ?? "", focus: face.focus } : null;
}

const atLeastOne = <T>(items: T[]): items is [T, ...T[]] => items.length > 0;

/** What was written down about pandas, the latest first. */
export async function loadWrittenNews(locale: PublicLocale): Promise<News[]> {
  const [entries, events, { pandas }] = await Promise.all([loadEntries(), loadEvents(), loadV2PublicPandaList()]);
  const bySlug = new Map(pandas.map((panda) => [panda.slug, panda]));
  const about = entries.map((entry) => entry.pandaSlugs.flatMap((slug) => bySlug.get(slug) ?? []));
  const faces = await loadNamedFaces([...new Set(about.flat())], locale);
  return entries.flatMap((entry, index): News[] => {
    const told = about[index]!.map((panda) => plainFace(faces.get(panda.id)!));
    if (!atLeastOne(told)) return [];
    const words = locale === "en" ? entry.en ?? entry : entry;
    return [{
      id: entry.id,
      on: entry.happenedOn,
      title: words.title,
      line: words.line,
      inChinese: locale === "en" && !entry.en,
      ongoing: entry.ongoing,
      count: entry.count,
      kinds: kindsOf(eventsBehind({ pandaIds: about[index]!.map((panda) => panda.id), on: entry.happenedOn, ongoing: entry.ongoing }, events)),
      pandas: told,
      photos: entry.photos.map((photo) => {
        const panda = bySlug.get(photo.pandaSlug);
        return { url: photo.url, name: panda ? indexName(panda, locale) : "", credit: photo.credit };
      }),
      still: stillOf(about[index]!.map((panda) => faces.get(panda.id)), locale),
      source: { url: entry.sourceUrl, publisher: entry.sourcePublisher },
    }];
  });
}

/** The written news and, for what nobody wrote about, the bare facts of the last twelve months. */
export async function loadNews(locale: PublicLocale, now: Date): Promise<News[]> {
  const today = now.toISOString().slice(0, 10);
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - MONTHS_BACK + 1, 1)).toISOString().slice(0, 10);
  const [written, entries, events, { pandas }, { places }] = await Promise.all([
    loadWrittenNews(locale), loadEntries(), loadEvents(), loadV2PublicPandaList(), loadV2PublicPlaceList(),
  ]);
  const t = newsCopy[locale];
  const byId = new Map(pandas.map((panda) => [panda.id, panda]));
  const idOf = new Map(pandas.map((panda) => [panda.slug, panda.id]));
  const untold = untoldEvents(entries.map((entry) => ({
    pandaIds: entry.pandaSlugs.flatMap((slug) => idOf.get(slug) ?? []), on: entry.happenedOn, ongoing: entry.ongoing,
  })), events);
  const typeOf = typeAmong(new Set(places.flatMap((place) => (place.country_code === "CN" ? [place.id] : []))));
  const groups = groupEvents(untold, from, today, typeOf).map((group) => ({
    ...group,
    // A birth names the mother too; it is the news of the cub.
    pandas: group.pandaIds.flatMap((id) => byId.get(id) ?? []).filter((panda) => group.type !== "birth" || panda.birth_date === group.on),
  }));
  const nameOfPlace = (id: string | null) => {
    const place = places.find((item) => item.id === id && item.place_type !== "coarse_location");
    return place ? placeWords(place.canonical_slug, placeName(place, locale), locale).name : null;
  };
  const [faces, sources] = await Promise.all([
    loadNamedFaces([...new Set(groups.flatMap((group) => group.pandas))], locale),
    Promise.all(groups.map((group) => (group.sourceId ? loadSource(group.sourceId) : null))),
  ]);
  const facts = groups.flatMap((group, index): News[] => {
    const about = group.pandas.map((panda) => plainFace(faces.get(panda.id)!));
    // The first time is only sure for a cub; a grown panda may have met visitors elsewhere.
    const first = group.type === "public_debut" && group.pandas.every((panda) => panda.birth_date && daysBetween(panda.birth_date, group.on) < CUB_DAYS);
    const words = t.event(first ? "first_debut" : group.type, nameOfPlace(group.from), nameOfPlace(group.to));
    if (!atLeastOne(about) || !words) return [];
    return [{
      id: `${group.on}-${group.type}-${about[0].slug}`,
      on: group.on,
      ...words,
      inChinese: false,
      ongoing: false,
      count: null,
      kinds: kindsOf([{ eventType: group.type }]),
      pandas: about,
      photos: [],
      still: stillOf(group.pandas.map((panda) => faces.get(panda.id)), locale),
      source: sources[index] ?? null,
    }];
  });
  return [...written, ...facts].sort((left, right) => right.on.localeCompare(left.on));
}
