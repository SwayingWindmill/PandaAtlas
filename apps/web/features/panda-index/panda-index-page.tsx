/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { FaceGrid, FaceItem } from "@/components/ui/face-grid";
import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { IndexFaces } from "@/features/panda-index/load-index-faces";
import {
  birthYear, countedBirthDate, FACES_SHOWN, indexName, PAGE_SIZE,
  type IndexPanda, type listPandas, type birthYears,
} from "@/features/panda-index/panda-index";
import { EVERY_PANDA, pandaIndexHref, type PandaIndexQuery } from "@/features/panda-index/panda-index-query";
import type { SharedClock } from "@zhipanda/my-panda";
import { SharedClocks } from "@/features/panda-index/shared-clocks";
import type { PublicLocale } from "@/lib/locales";

import styles from "./panda-index.module.css";

const copy = {
  zh: {
    title: (total: number) => `${total} 只熊猫`,
    search: "找熊猫",
    placeholder: "搜名字，比如 福宝",
    submit: "搜索",
    random: "随便看一只",
    views: "怎么看",
    places: "在哪里",
    years: "哪年生",
    list: "全部",
    listed: "这里只列了名单上写明住处的熊猫，其他的可以在“全部”里找。",
    undated: (count: number) => `名单上还有 ${count} 只没写出生年份，有些在资料页里能看到。`,
    filterNote: "有些熊猫的性别、是否在世只写在资料页里，这里筛不出来。",
    credit: (name: string) => `照片来自 ${name}`,
    aliveTitle: "在世的熊猫",
    deceasedTitle: "已离世的熊猫",
    comma: "，",
    jump: "跳到哪一年",
    count: (count: number) => `${count} 只`,
    all: (count: number) => `看全部 ${count} 只`,
    allOf: (year: string, count: number) => `看 ${year} 年出生的全部 ${count} 只`,
    deceased: "已离世",
    alive: "在世",
    male: "雄性",
    female: "雌性",
    narrow: "只看",
    bornIn: (year: string) => `${year} 年生`,
    yearTitle: (year: string) => `${year} 年生的熊猫`,
    searchTitle: (q: string) => `“${q}”`,
    found: (count: number) => `找到 ${count} 只`,
    none: "没有找到这样的熊猫。",
    noneHint: "换个名字试试，或者从全部熊猫里慢慢看。",
    everyone: "看全部熊猫",
    placeLink: "看看这个地方",
    places_found: "叫这个的地方",
    pages: "翻页",
    previous: "上一页",
    next: "下一页",
    page: (current: number, total: number) => `第 ${current} 页，共 ${total} 页`,
    earlier: (year: string) => `${year} 年`,
  },
  en: {
    title: (total: number) => `${total} pandas`,
    search: "Find a panda",
    placeholder: "Search a name, such as Fu Bao",
    submit: "Search",
    random: "Meet one at random",
    views: "Ways to look",
    places: "Where they live",
    years: "Year of birth",
    list: "All",
    listed: "Only pandas whose home is given in the list are shown here. Look for the others under “All”.",
    undated: (count: number) => `The list gives no year of birth for ${count} more. Some of their profiles do.`,
    filterNote: "For some pandas, only their own profile gives their sex or says whether they are alive, so they are missing here.",
    credit: (name: string) => `Photo: ${name}`,
    aliveTitle: "Living pandas",
    deceasedTitle: "Deceased pandas",
    comma: ", ",
    jump: "Jump to a year",
    count: (count: number) => `${count} ${count === 1 ? "panda" : "pandas"}`,
    all: (count: number) => `See all ${count}`,
    allOf: (year: string, count: number) => `See all ${count} born in ${year}`,
    deceased: "Deceased",
    alive: "Living",
    male: "Male",
    female: "Female",
    narrow: "Show only",
    bornIn: (year: string) => `Born ${year}`,
    yearTitle: (year: string) => `Pandas born in ${year}`,
    searchTitle: (q: string) => `“${q}”`,
    found: (count: number) => `${count} ${count === 1 ? "panda" : "pandas"} found`,
    none: "No panda like that.",
    noneHint: "Try another name, or look through all of them.",
    everyone: "See all pandas",
    placeLink: "See this place",
    places_found: "Places with this name",
    pages: "Pages",
    previous: "Previous",
    next: "Next",
    page: (current: number, total: number) => `Page ${current} of ${total}`,
    earlier: (year: string) => year,
  },
} as const;

type Copy = (typeof copy)[PublicLocale];

interface NamedPlace {
  slug: string;
  name: string;
}

export type PandaIndexContent =
  | { view: "places"; clocks: SharedClock<IndexPanda>[] }
  | { view: "years"; years: ReturnType<typeof birthYears>; undated: number }
  | { view: "list"; result: ReturnType<typeof listPandas>; place: NamedPlace | null; places: NamedPlace[]; nearYears: string[] };

export function PandaIndexPage({ locale, total, query, content, faces }: {
  locale: PublicLocale;
  total: number;
  query: PandaIndexQuery;
  content: PandaIndexContent;
  faces: IndexFaces;
}) {
  const t = copy[locale];
  const everyone = content.view === "list" && !query.q && !query.place && !query.born;
  return (
    <div className={`${page.page} ${styles.index}`} data-testid="panda-index">
      <header className={styles.top}>
        <h1>{t.title(total)}</h1>
        <form role="search" aria-label={t.search} action={`/${locale}/pandas`} method="get">
          <PandaIcon name="find" />
          <input name="q" type="search" aria-label={t.search} defaultValue={query.q} placeholder={t.placeholder} autoComplete="off" />
          <button type="submit" className={page.solid}>{t.submit}</button>
        </form>
        <div className={styles.views}>
          <nav aria-label={t.views}>
            <Link href={pandaIndexHref(locale) as Route} aria-current={content.view === "places" ? "page" : undefined}>{t.places}</Link>
            <Link href={pandaIndexHref(locale, { view: "years" }) as Route} aria-current={content.view === "years" ? "page" : undefined}>{t.years}</Link>
            <Link href={pandaIndexHref(locale, EVERY_PANDA) as Route} aria-current={everyone ? "page" : undefined}>{t.list}</Link>
          </nav>
          <Link href={`/${locale}/games/random` as Route} prefetch={false} className={page.quiet}>{t.random}</Link>
        </div>
      </header>
      {content.view === "places" ? <Homes content={content} faces={faces} locale={locale} t={t} /> : null}
      {content.view === "years" ? <Years content={content} faces={faces} locale={locale} t={t} /> : null}
      {content.view === "list" ? <List content={content} query={query} everyone={everyone} faces={faces} locale={locale} t={t} /> : null}
    </div>
  );
}

function faceOf(panda: IndexPanda, faces: IndexFaces, locale: PublicLocale) {
  const face = faces.get(panda.id);
  return { id: panda.id, slug: panda.slug, name: indexName(panda, locale), photo: face?.photo ?? null, focus: face?.focus ?? null, lang: locale === "en" && !panda.name_en ? "zh-CN" : undefined };
}

function Homes({ content, faces, locale, t }: { content: Extract<PandaIndexContent, { view: "places" }>; faces: IndexFaces; locale: PublicLocale; t: Copy }) {
  return (
    <>
      <SharedClocks
        locale={locale}
        clocks={content.clocks.map((clock) => ({
          ...clock,
          homes: clock.homes.map((home) => ({
            slug: home.slug,
            name: home.name,
            count: home.pandas.length,
            position: home.position,
            allHref: home.pandas.length > FACES_SHOWN ? pandaIndexHref(locale, { view: "list", place: home.slug }) : null,
            pandas: home.pandas.slice(0, FACES_SHOWN).map((panda) => ({ ...faceOf(panda, faces, locale), birthDate: countedBirthDate(panda) })),
          })),
        }))}
      />
      <Rest text={t.listed}>
        <Link href={pandaIndexHref(locale, EVERY_PANDA) as Route} className={page.solid}>{t.everyone}</Link>
      </Rest>
    </>
  );
}

function Years({ content, faces, locale, t }: { content: Extract<PandaIndexContent, { view: "years" }>; faces: IndexFaces; locale: PublicLocale; t: Copy }) {
  return (
    <>
      <nav className={styles.jump} aria-label={t.jump}>
        {content.years.map(({ year }) => <a key={year} href={`#born${year}`}>{year}</a>)}
      </nav>
      {content.years.map(({ year, pandas }) => (
        <section key={year} id={`born${year}`} className={styles.year} aria-labelledby={`born${year}-title`}>
          <div>
            <h2 id={`born${year}-title`}>{year}</h2>
            <p>{t.count(pandas.length)}</p>
          </div>
          <div>
            <FaceGrid label={year}>
              {pandas.slice(0, FACES_SHOWN).map((panda) => {
                const { id, slug, ...face } = faceOf(panda, faces, locale);
                return <FaceItem key={id} href={`/${locale}/pandas/${slug}`} {...face} note={panda.status === "deceased" ? t.deceased : null} />;
              })}
            </FaceGrid>
            {pandas.length > FACES_SHOWN ? (
              <Link href={pandaIndexHref(locale, { view: "list", born: year }) as Route} className={page.quiet} aria-label={t.allOf(year, pandas.length)}>
                {t.all(pandas.length)}
              </Link>
            ) : null}
          </div>
        </section>
      ))}
      {content.undated ? <Rest text={t.undated(content.undated)} /> : null}
    </>
  );
}

function Rest({ text, children }: { text: string; children?: ReactNode }) {
  return <section className={styles.rest}><p>{text}</p>{children}</section>;
}

function List({ content, query, everyone, faces, locale, t }: {
  content: Extract<PandaIndexContent, { view: "list" }>;
  query: PandaIndexQuery;
  everyone: boolean;
  faces: IndexFaces;
  locale: PublicLocale;
  t: Copy;
}) {
  const { result, place, places, nearYears } = content;
  const title = query.q ? t.searchTitle(query.q) : place ? place.name : query.born ? t.yearTitle(query.born)
    : query.status === "alive" ? t.aliveTitle : query.status === "deceased" ? t.deceasedTitle : null;
  // Choosing one again takes it away.
  const choice = (label: string, change: Partial<PandaIndexQuery>, chosen: boolean) => (
    <Link
      href={pandaIndexHref(locale, { ...query, page: 1, ...(chosen ? Object.fromEntries(Object.keys(change).map((key) => [key, null])) : change) }) as Route}
      aria-current={chosen ? "true" : undefined}
      scroll={false}
    >
      {label}{chosen ? <PandaIcon name="cross" /> : null}
    </Link>
  );
  return (
    <section className={styles.list} aria-labelledby="index-list-title">
      <header>
        <div className={everyone && !query.status && !query.sex ? "sr-only" : undefined}>
          <h2 id="index-list-title" className={title ? undefined : "sr-only"}>{title ?? t.list}</h2>
          <p data-testid="index-found">{t.found(result.total)}</p>
          {query.status || query.sex ? <p className={styles.small}>{t.filterNote}</p> : null}
          {place ? <Link href={`/${locale}/places/${place.slug}` as Route} className={page.quiet}><PandaIcon name="pin" />{t.placeLink}</Link> : null}
          {nearYears.map((year) => (
            <Link key={year} href={pandaIndexHref(locale, { view: "list", born: year }) as Route} className={page.quiet}>{t.earlier(year)}</Link>
          ))}
        </div>
        <nav aria-label={t.narrow} className={styles.choices}>
          {query.place ? null : choice(t.alive, { status: "alive" }, query.status === "alive")}
          {query.place ? null : choice(t.deceased, { status: "deceased" }, query.status === "deceased")}
          {choice(t.male, { sex: "male" }, query.sex === "male")}
          {choice(t.female, { sex: "female" }, query.sex === "female")}
        </nav>
      </header>
      {places.length ? (
        <div className={styles.places}>
          <h3>{t.places_found}</h3>
          <ul>{places.map((item) => <li key={item.slug}><Link href={`/${locale}/places/${item.slug}` as Route}><PandaIcon name="pin" />{item.name}</Link></li>)}</ul>
        </div>
      ) : null}
      {result.shown.length ? (
        <ol className={styles.wall} start={(result.page - 1) * PAGE_SIZE + 1}>
          {result.shown.map((panda) => {
            const face = faceOf(panda, faces, locale);
            const year = birthYear(panda);
            const credit = faces.get(panda.id)?.credit;
            const facts = [year && year !== query.born ? t.bornIn(year) : null, panda.status === "deceased" ? t.deceased : null].filter(Boolean);
            return (
              <li key={face.id}>
                <Link href={`/${locale}/pandas/${face.slug}` as Route}>
                  <span className={styles.photo} data-empty={face.photo ? undefined : ""} aria-hidden="true">
                    {face.photo
                      ? <img src={face.photo} alt="" loading="lazy" decoding="async" style={face.focus ? { objectPosition: `${face.focus.x}% ${face.focus.y}%` } : undefined} />
                      : <ZhiPandaMark />}
                  </span>
                  <b lang={face.lang}>{face.name}</b>
                  {facts.length ? <span className={styles.facts}>{facts.join(t.comma)}</span> : null}
                </Link>
                {credit ? <small>{t.credit(credit)}</small> : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={styles.none}>
          <p><b>{t.none}</b></p>
          <p>{t.noneHint}</p>
          <Link href={pandaIndexHref(locale, EVERY_PANDA) as Route} className={page.solid}>{t.everyone}</Link>
        </div>
      )}
      {result.pages > 1 ? (
        <nav className={styles.pages} aria-label={t.pages}>
          {result.page > 1 ? <Link rel="prev" className={page.solid} href={pandaIndexHref(locale, { ...query, page: result.page - 1 }) as Route}>{t.previous}</Link> : <span />}
          <span>{t.page(result.page, result.pages)}</span>
          {result.page < result.pages ? <Link rel="next" className={page.solid} href={pandaIndexHref(locale, { ...query, page: result.page + 1 }) as Route}>{t.next}</Link> : <span />}
        </nav>
      ) : null}
    </section>
  );
}
