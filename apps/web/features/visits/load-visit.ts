import "server-only";

import { kilometresBetween } from "@zhipanda/world-map";

import { buildInstitutionPageViewModel, type InstitutionFacilityItem, type InstitutionPageViewModel } from "@/features/institutions/institution-page-view-model";
import { placeWords } from "@/features/map/place-names";
import { loadWrittenNews } from "@/features/news/load-news";
import type { News } from "@/features/news/news";
import { fame, loadNamedFaces, plainFace, type CreditedFace, type NamedFace, type NamedPanda } from "@/features/panda-index/named-faces";
import { indexName, pandaHomes, type IndexPanda } from "@/features/panda-index/panda-index";
import { heroAmong } from "@/features/portraits/heroes";
import { largePhotoAmong } from "@/features/portraits/large-photo";
import { loadV2PublicPandaList, loadV2PublicPlaceList, type PublicInstitutionRecord } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";
import type { PandaDetail } from "@/lib/types";

import { visitCopy } from "./visit-copy";

const OTHERS_SHOWN = 8;
/** How many of the best-known pandas of a place are asked for a photo that can stand for it. */
const LEADS_ASKED = 3;

export interface VisitPanda extends NamedFace {
  /** A full day of birth, to tell the age from. */
  birthDate: string | null;
  sure: boolean;
  /** Who it is in one line: when it was born, and to whom. */
  about: string;
}

export interface OtherPlace {
  slug: string;
  name: string;
  count: number;
  kilometres: number | null;
  photo: (CreditedFace & { photo: string }) | null;
}

export interface Visit {
  view: InstitutionPageViewModel;
  /** The zoo or base this page is about; null on the page of an institution that has several. */
  facility: InstitutionFacilityItem | null;
  name: string;
  word: string;
  /** The name in both languages, for the visitor's own list. */
  names: { nameZh: string; nameEn: string };
  residents: VisitPanda[];
  /** A panda whose cut-out opens the page. */
  hero: NamedFace | null;
  /** Without one, the best photo there is. */
  photo: (CreditedFace & { photo: string }) | null;
  news: News[];
  others: OtherPlace[];
}

type Relations = ReadonlyMap<string, { mother?: string; father?: string }>;

async function loadParents(): Promise<Relations> {
  const parents = new Map<string, { mother?: string; father?: string }>();
  for (const { childId, parentId, parentRole, status } of requirePublicCollection(await settlePublicRead(createServerV2Client().GET("/api/v2/lineage"))).items) {
    if (status !== "confirmed" || (parentRole !== "mother" && parentRole !== "father")) continue;
    parents.set(childId, { ...parents.get(childId), [parentRole]: parentId });
  }
  return parents;
}

function tell(panda: PandaDetail, pandas: ReadonlyMap<string, IndexPanda>, parents: Relations, locale: PublicLocale): string {
  const t = visitCopy[locale];
  const nameOf = (id: string | undefined) => {
    const other = id ? pandas.get(id) : undefined;
    return other ? indexName(other, locale) : null;
  };
  const { mother, father } = parents.get(panda.id) ?? {};
  const littermates = mother && panda.birth_date?.length === 10
    ? [...pandas.values()].filter((other) => other.id !== panda.id && other.birth_date === panda.birth_date && parents.get(other.id)?.mother === mother)
    : [];
  return t.join([
    t.sex[panda.gender],
    panda.birth_date ? t.born(panda.birth_date) : null,
    littermates.length ? t.twin(littermates.map((other) => indexName(other, locale))) : null,
    t.parents(nameOf(mother), nameOf(father)),
  ].filter((part): part is string => Boolean(part)));
}

/** Everything the page of a place says. `facilitySlug` picks one base of an institution that has several. */
export async function loadVisit(record: PublicInstitutionRecord, facilitySlug: string, locale: PublicLocale): Promise<Visit> {
  const one = record.places.find((place) => place.slug === facilitySlug) ?? (record.places.length === 1 ? record.places[0] : undefined);
  const view = buildInstitutionPageViewModel(one ? { ...record, places: [one] } : record, locale);
  const facility = one ? view.facilities[0] ?? null : null;
  const [{ pandas }, { places }, parents, written] = await Promise.all([
    loadV2PublicPandaList(),
    loadV2PublicPlaceList(),
    loadParents(),
    // The page is about the place; without the news it is still whole.
    loadWrittenNews(locale).catch(() => []),
  ]);

  const homes = pandaHomes(pandas, places, locale);
  const own = new Set(record.places.map((place) => place.slug));
  const from = facility?.position ?? null;
  const away = (home: (typeof homes)[number]) => (from && home.position ? kilometresBetween(from, home.position) : null);
  const others = homes
    .filter((home) => (facility ? home.slug !== facility.slug : own.has(home.slug)))
    // The other bases of the same institution first, then the nearest.
    .sort((left, right) => Number(own.has(right.slug)) - Number(own.has(left.slug)) || (away(left) ?? Infinity) - (away(right) ?? Infinity))
    .slice(0, OTHERS_SHOWN)
    .map((home) => ({ home, leads: [...home.pandas].sort((left, right) => fame(left.slug, true) - fame(right.slug, true)).slice(0, LEADS_ASKED) }));

  const here = new Set(view.residents.map((panda) => panda.id));
  const residents = record.pandas.filter((panda) => here.has(panda.id));
  const faces = await loadNamedFaces([...new Map<string, NamedPanda>([...residents, ...others.flatMap((other) => other.leads)].map((panda) => [panda.id, panda])).values()], locale);
  const rank = ({ id, slug }: NamedPanda) => fame(slug, Boolean(faces.get(id)?.photo));
  residents.sort((left, right) => rank(left) - rank(right) || (right.birth_date ?? "").localeCompare(left.birth_date ?? ""));

  const slugs = new Set(residents.map((panda) => panda.slug));
  const heroSlug = heroAmong(residents.map((panda) => panda.slug));
  const heroPanda = residents.find((panda) => panda.slug === heroSlug);
  const byId = new Map(pandas.map((panda) => [panda.id, panda]));
  const words = facility ? placeWords(facility.slug, facility.name, locale) : { name: view.name, mark: locale === "zh" ? "熊猫中心" : "Panda bases" };
  return {
    view,
    facility,
    name: words.name,
    names: { nameZh: facility ? placeWords(facility.slug, one?.nameZh ?? facility.name, "zh").name : view.name, nameEn: facility ? placeWords(facility.slug, one?.nameEn ?? facility.name, "en").name : view.name },
    // A long name does not fit behind a head.
    word: [...words.name].length <= (locale === "zh" ? 5 : 9) ? words.name : words.mark,
    residents: residents.map((panda) => ({
      ...plainFace(faces.get(panda.id)!),
      birthDate: panda.birth_date?.length === 10 ? panda.birth_date : null,
      sure: panda.status === "alive",
      about: tell(panda, byId, parents, locale),
    })),
    hero: heroPanda ? plainFace(faces.get(heroPanda.id)!) : null,
    photo: heroPanda ? null : largePhotoAmong(residents.map((panda) => faces.get(panda.id)), locale),
    news: written.filter((news) => news.ongoing && news.pandas.some((panda) => slugs.has(panda.slug))),
    others: others.map(({ home, leads }) => {
      const kilometres = away(home);
      return {
        slug: home.slug,
        name: placeWords(home.slug, home.name, locale).name,
        count: home.pandas.length,
        kilometres: kilometres === null ? null : Math.round(kilometres),
        photo: largePhotoAmong(leads.map((panda) => faces.get(panda.id)), locale),
      };
    }),
  };
}
