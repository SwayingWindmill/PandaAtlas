"use client";

import { visitorDay } from "@zhipanda/my-panda";
import type { Route } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { PandaFace } from "@/components/ui/panda-face";
import section from "@/components/ui/page-section.module.css";
import type { PublicLocale } from "@/lib/locales";
import { useNow } from "@/lib/my-panda/my-panda-store";

import { isHappening, tallyOf, type News } from "./news";
import { newsCopy } from "./news-copy";
import styles from "./news-page.module.css";

/** Whose days are being counted, with a ring that fills up. */
export function NewsWaiting({ news, locale }: { news: readonly News[]; locale: PublicLocale }) {
  const t = newsCopy[locale];
  const now = useNow();
  const today = now && new Date(visitorDay(now)).toISOString().slice(0, 10);
  const waiting = news.filter((item) => item.count && (!today || isHappening(item, today)));
  if (!waiting.length) return null;
  return (
    <section className={section.section} aria-labelledby="news-waiting">
      <h2 id="news-waiting">{t.waiting}</h2>
      <p className={section.lede}>{t.waitingText}</p>
      <ul className={styles.rings}>
        {waiting.flatMap((item) => {
          const tally = today ? tallyOf(item.count, today) : null;
          const days = item.count!.days;
          return item.pandas.map((panda) => (
            <li key={panda.slug}>
              <Link href={`/${locale}/pandas/${panda.slug}` as Route}>
                <span className={styles.ring}>
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx="50" cy="50" r="47" pathLength="100" data-open={days ? undefined : ""} />
                    {days ? <circle cx="50" cy="50" r="47" pathLength="100" data-passed="" style={{ "--passed": tally ? (tally.day / days) * 100 : 0 } as CSSProperties} /> : null}
                  </svg>
                  <PandaFace src={panda.photo} focus={panda.focus} lazy className={styles.ringFace} />
                </span>
                <b>{panda.name}</b>
              </Link>
              <p>{tally ? t.tally(item.count!.label, tally.day) : "\u00a0"}</p>
              <small>{days ? t.atLeast(days) : t.noLength}</small>
            </li>
          ));
        })}
      </ul>
    </section>
  );
}
