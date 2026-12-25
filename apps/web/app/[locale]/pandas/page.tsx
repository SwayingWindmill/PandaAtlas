import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { loadIndexFaces } from "@/features/panda-index/load-index-faces";
import { birthYears, FACES_SHOWN, listPandas, pandaHomes, placeName, plainTerm, sharedClocks } from "@/features/panda-index/panda-index";
import { PandaIndexPage, type PandaIndexContent } from "@/features/panda-index/panda-index-page";
import { parsePandaIndexQuery, type RawQuery } from "@/features/panda-index/panda-index-query";
import { loadV2PublicPandaList, loadV2PublicPlaceList } from "@/features/public-content/public-v2";
import { parsePublicLocale } from "@/lib/locales";
import { buildPublicMetadata } from "@/lib/public-metadata";

interface PandasPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawQuery>;
}

const copy = {
  zh: {
    title: "全部熊猫，看看它们在哪里 | 吱熊猫",
    description: "看各地的熊猫现在几点、大概在做什么，按住处和出生年份找熊猫，或者直接搜名字。",
  },
  en: {
    title: "All pandas and where they live | ZhiPanda",
    description: "See what time it is where pandas live and what they are probably doing. Look by home or year of birth, or search a name.",
  },
} as const;

export async function generateMetadata({ params }: PandasPageProps): Promise<Metadata> {
  const locale = parsePublicLocale((await params).locale);
  if (!locale) return {};
  return buildPublicMetadata({ locale, ...copy[locale], path: "/pandas" });
}

export default async function PandasPage({ params, searchParams }: PandasPageProps) {
  const [{ locale: rawLocale }, rawQuery] = await Promise.all([params, searchParams]);
  const locale = parsePublicLocale(rawLocale);
  if (!locale) notFound();

  const query = parsePandaIndexQuery(rawQuery);
  const [{ pandas }, { places }] = await Promise.all([loadV2PublicPandaList(), loadV2PublicPlaceList()]);
  let content: PandaIndexContent;
  let shown: ReadonlyArray<{ id: string; slug: string }>;

  if (query.view === "places") {
    const clocks = sharedClocks(pandaHomes(pandas, places, locale), new Date());
    const homes = clocks.flatMap((clock) => clock.homes);
    const settled = new Set(homes.flatMap((home) => home.pandas.map((panda) => panda.id)));
    content = {
      view: "places",
      clocks,
      homeless: pandas.filter((panda) => panda.status === "alive" && !settled.has(panda.id)).length,
    };
    shown = homes.flatMap((home) => home.pandas.slice(0, FACES_SHOWN));
  } else if (query.view === "years") {
    const years = birthYears(pandas);
    content = { view: "years", years, undated: pandas.length - years.reduce((sum, year) => sum + year.pandas.length, 0) };
    shown = years.flatMap((year) => year.pandas.slice(0, FACES_SHOWN));
  } else {
    const result = listPandas(pandas, query, locale);
    const term = plainTerm(query.q);
    const place = places.find((item) => item.canonical_slug === query.place);
    const years = query.born ? birthYears(pandas).map((item) => item.year) : [];
    content = {
      view: "list",
      result,
      place: place ? { slug: place.canonical_slug, name: placeName(place, locale) } : null,
      places: term
        ? places
          .filter((item) => item.place_type !== "coarse_location"
            && [item.canonical_slug, ...item.names.map((name) => name.value)].some((name) => plainTerm(name).includes(term)))
          .map((item) => ({ slug: item.canonical_slug, name: placeName(item, locale) }))
        : [],
      nearYears: years.filter((_, index) => years[index + 1] === query.born || years[index - 1] === query.born).reverse(),
    };
    shown = result.shown;
  }

  return (
    <main id="main-content">
      <PandaIndexPage locale={locale} total={pandas.length} query={query} content={content} faces={await loadIndexFaces(shown)} />
    </main>
  );
}
