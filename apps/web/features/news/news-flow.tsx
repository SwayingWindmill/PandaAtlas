"use client";

/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import section from "@/components/ui/page-section.module.css";
import type { PublicLocale } from "@/lib/locales";
import { useMyPanda } from "@/lib/my-panda/my-panda-store";

import { byMonth, NEWS_KINDS, type News, type NewsKind } from "./news";
import { newsCopy } from "./news-copy";
import styles from "./news-page.module.css";

type Filter = "all" | "mine" | NewsKind;

/** Everything of the past year by month, or only what the visitor asks for. */
export function NewsFlow({ news, locale }: { news: readonly News[]; locale: PublicLocale }) {
  const t = newsCopy[locale];
  const mine = useMyPanda();
  const [filter, setFilter] = useState<Filter>("all");
  // The choice of a panda can be taken back in another window.
  const current = filter === "mine" && !mine ? "all" : filter;
  const shown = news.filter((item) =>
    current === "all" || (current === "mine" ? item.pandas.some((panda) => panda.slug === mine?.slug) : item.kinds.includes(current)));
  const filters: Array<{ key: Filter; label: string }> = [
    { key: "all", label: t.all },
    ...(mine ? [{ key: "mine" as const, label: t.mine(locale === "zh" ? mine.nameZh : mine.nameEn) }] : []),
    ...NEWS_KINDS.filter((kind) => news.some((item) => item.kinds.includes(kind))).map((kind) => ({ key: kind, label: t.kinds[kind] })),
  ];

  const pictured = new Set<string>();
  const months = byMonth(shown).map(({ month, news: items }) => {
    const pictures = [
      ...items.flatMap((item) => item.photos.map((photo) => ({ photo, focus: null, ofThatDay: true }))),
      ...items.flatMap((item) => (item.still ? [{ photo: item.still, focus: item.still.focus, ofThatDay: false }] : [])),
    ];
    // One month does not repeat the photo of another.
    const picture = pictures.find(({ photo }) => !pictured.has(photo.url)) ?? null;
    if (picture) pictured.add(picture.photo.url);
    return { month, items, picture };
  });

  return (
    <section className={`${section.section} ${section.mist}`} aria-labelledby="news-flow">
      <div className={styles.flowTop}>
        <h2 id="news-flow">{t.list}</h2>
        <div role="group" aria-label={t.show} className={`${section.chips} ${styles.filters}`}>
          {filters.map(({ key, label }) => (
            <button key={key} type="button" aria-pressed={key === current} onClick={() => setFilter(key)}>
              {key === "mine" ? <PandaIcon name="heart" /> : null}{label}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        {shown.length ? null : <p className={styles.none}>{t.none}</p>}
        {months.map(({ month, items, picture }) => (
          <section key={month} className={styles.month} aria-labelledby={`news-${month}`}>
            <div>
              <h3 id={`news-${month}`}>{t.month(month)}</h3>
              {picture ? (
                <figure>
                  <img src={picture.photo.url} alt={picture.photo.name} loading="lazy" decoding="async" style={picture.focus ? { objectPosition: `${picture.focus.x}% ${picture.focus.y}%` } : undefined} />
                  <figcaption>{t.caption(picture.photo.name, picture.ofThatDay)}{picture.photo.credit ? t.credit(picture.photo.credit) : null}</figcaption>
                </figure>
              ) : null}
            </div>
            <ul>
              {items.map((item) => (
                <li key={item.id} id={item.id}>
                  <span className={styles.faces}>
                    {item.pandas.slice(0, 3).map((panda) => (
                      <Link key={panda.slug} href={`/${locale}/pandas/${panda.slug}` as Route} aria-label={panda.name}><PandaFace src={panda.photo} focus={panda.focus} lazy className={styles.face} /></Link>
                    ))}
                  </span>
                  <div lang={item.inChinese ? "zh-CN" : undefined}>
                    <h4>{t.about(item.pandas.map((panda) => panda.name), item.title)}</h4>
                    <p><time dateTime={item.on}>{t.day(item.on)}</time>{locale === "zh" ? "。" : ". "}{item.line} {item.source ? <a href={item.source.url} rel="noopener">{t.source(item.source.publisher)}</a> : null}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
