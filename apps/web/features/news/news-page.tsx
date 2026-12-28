import type { Route } from "next";
import Link from "next/link";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { heroStyles, PandaHero, type HeroPicture } from "@/components/ui/panda-hero";
import section from "@/components/ui/page-section.module.css";
import { heroAmong, HEROES, heroCredit } from "@/features/portraits/heroes";
import type { PublicLocale } from "@/lib/locales";

import { isHappening, type News } from "./news";
import { NewsBirthdays, type BirthdayFace } from "./news-birthdays";
import { newsCopy } from "./news-copy";
import { NewsFlow } from "./news-flow";
import { NewsWaiting } from "./news-waiting";
import styles from "./news-page.module.css";

const LATEST = 3;

/** The news that opens the page: something still going on about a panda whose photo can carry it, else the latest such. */
function opening(news: readonly News[], today: string) {
  const carried = news.flatMap((item) => {
    const slug = heroAmong(item.pandas.map((panda) => panda.slug));
    const panda = item.pandas.find((other) => other.slug === slug);
    return panda ? [{ item, panda }] : [];
  });
  return carried.find(({ item }) => isHappening(item, today)) ?? carried[0] ?? null;
}

export function NewsPage({ news, birthdays, today, locale }: { news: readonly News[]; birthdays: readonly BirthdayFace[]; today: string; locale: PublicLocale }) {
  const t = newsCopy[locale];
  const lead = opening(news, today);
  const picture: HeroPicture | null = lead && { kind: "cutout", slug: lead.panda.slug, ground: HEROES[lead.panda.slug]!.ground };
  const headline = (item: News) => t.about(item.pandas.map((panda) => panda.name), item.title);
  const latest = news.filter((item) => item !== lead?.item).slice(0, LATEST);

  return (
    <main id="main-content" className={page.page}>
      <PandaHero picture={picture} word={t.title} credit={lead ? <>{t.inPhoto(lead.panda.name)}{t.credit(heroCredit(lead.panda.slug, locale))}</> : null}>
        {lead ? (
          <div lang={lead.item.inChinese ? "zh-CN" : undefined}>
            <p className={heroStyles.lead}>{headline(lead.item)}</p>
            <p>{t.day(lead.item.on)}{locale === "zh" ? "。" : ". "}{lead.item.line}</p>
          </div>
        ) : <p>{news.length ? t.lead : t.empty}</p>}
        {lead ? (
          <div className={heroStyles.acts}>
            <Link href={`/${locale}/pandas/${lead.panda.slug}` as Route} className={page.primary}>{t.open(lead.panda.name)}</Link>
            {lead.item.source ? <a href={lead.item.source.url} rel="noopener" className={page.quiet}>{t.source(lead.item.source.publisher)}</a> : null}
          </div>
        ) : null}
      </PandaHero>
      {latest.length ? (
        <ul className={styles.latest} aria-label={t.latest}>
          {latest.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} lang={item.inChinese ? "zh-CN" : undefined}>
                <PandaFace src={item.pandas[0].photo} focus={item.pandas[0].focus} className={styles.latestFace} />
                <span><b>{headline(item)}</b><small>{t.day(item.on)}</small></span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <NewsWaiting news={news.filter((item) => item.count && isHappening(item, today))} locale={locale} />
      {news.length ? <NewsFlow news={news} locale={locale} /> : null}
      <NewsBirthdays pandas={birthdays} locale={locale} />
      <p className={section.foot}>{news[0] ? t.updated(news[0].on) : null}{locale === "zh" ? null : " "}{t.foot}</p>
    </main>
  );
}
