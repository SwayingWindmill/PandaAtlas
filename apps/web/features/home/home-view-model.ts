import { buildPandaCard, pandaName, type PandaCard } from "@/features/my-panda/panda-card";
import type { PublicAtlasDataset } from "@/features/public-content/public-release";
import { pandaCoverMedia } from "@/features/public-content/public-v2";
import { fullDate, localDay } from "@/lib/my-panda/panda-day";
import type { PublicLocale } from "@/lib/locales";
import type { PandaDetail, PandaStatus } from "@/lib/types";

import { HOME_PICKS } from "./home-picks";

const PICK_COUNT = 8;
const NAME_COUNT = 48;

export interface NamedPanda {
  slug: string;
  name: string;
}

export interface BirthdayPanda extends NamedPanda {
  status: PandaStatus;
}

export interface HomeViewModel {
  picks: PandaCard[];
  /** The pick a new visitor sees first. It moves on by a day whenever the edge cache renders the page again. */
  pickOfTheDay: number;
  totalPublished: number;
  /** Pandas by the day of the year they were born, keyed MM-DD. */
  birthdays: Record<string, BirthdayPanda[]>;
  /** The names on the wall, which move on with the pick. */
  names: NamedPanda[];
}

type PandaPhoto = PandaDetail["media"][number];

function named(panda: PandaDetail, locale: PublicLocale): NamedPanda {
  return { slug: panda.slug, name: pandaName(panda, locale) };
}

/** Curated picks first. Others stand in when a pick is no longer published or alive. */
export function homePickCandidates(pandas: PandaDetail[]): PandaDetail[] {
  const alive = pandas.filter((panda) => panda.status === "alive");
  const curated = HOME_PICKS.flatMap(({ slug }) => alive.find((panda) => panda.slug === slug) ?? []);
  const others = alive.filter((panda) => !curated.includes(panda) && fullDate(panda.birth_date) && panda.current_place?.facility_id);
  return [...curated, ...others].slice(0, PICK_COUNT + 4);
}

function birthdaysByDay(pandas: PandaDetail[], locale: PublicLocale): Record<string, BirthdayPanda[]> {
  const days: Record<string, BirthdayPanda[]> = {};
  for (const panda of pandas) {
    const birthDate = fullDate(panda.birth_date);
    if (birthDate) (days[birthDate.slice(5)] ??= []).push({ ...named(panda, locale), status: panda.status });
  }
  return days;
}

/** Pandas with a known home, a page of them per day of rendering. */
function namesOfTheDay(pandas: PandaDetail[], day: number, locale: PublicLocale): NamedPanda[] {
  // A few records have no Chinese name yet, so their Chinese page shows a romanized one; the wall skips them.
  const pool = [...new Map(pandas
    .filter((panda) => panda.status === "alive" && panda.current_place?.facility_id)
    .filter((panda) => locale === "en" || !/[a-z]/i.test(panda.name_zh))
    .map((panda) => [pandaName(panda, locale), named(panda, locale)])).values()];
  const start = (day * NAME_COUNT) % Math.max(pool.length, 1);
  return [...pool.slice(start), ...pool.slice(0, start)].slice(0, NAME_COUNT);
}

export function buildHomeViewModel(
  dataset: PublicAtlasDataset,
  photos: ReadonlyMap<string, PandaPhoto>,
  locale: PublicLocale,
  now: Date,
): HomeViewModel {
  const day = localDay(now, "Asia/Shanghai") / 86_400_000;
  const picks = homePickCandidates(dataset.pandas).flatMap((panda) => {
    const asset = photos.get(panda.id);
    const card = buildPandaCard(panda, dataset, locale);
    const photo = asset ? pandaCoverMedia(asset, card.name, locale) : null;
    if (!photo) return [];
    const pick = HOME_PICKS.find((item) => item.slug === panda.slug);
    // Commercial use of Pandapia photos is not confirmed yet (issue #961), so none stands in for a pick.
    if (!pick && /pandapia/i.test(photo.credit ?? "")) return [];
    return [{
      ...card,
      photo,
      focus: pick?.focus ?? null,
      ground: pick?.ground ?? null,
      city: pick && pick.placeSlug === card.placeSlug ? pick.city[locale] : card.city,
    }];
  }).slice(0, PICK_COUNT);
  if (!picks.length) throw new Error("The home page needs at least one living panda with a photo.");

  return {
    picks,
    pickOfTheDay: day % picks.length,
    totalPublished: dataset.pandas.length,
    birthdays: birthdaysByDay(dataset.pandas, locale),
    names: namesOfTheDay(dataset.pandas, day, locale),
  };
}
