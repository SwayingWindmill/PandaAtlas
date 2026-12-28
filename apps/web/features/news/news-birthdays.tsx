"use client";

import { daysUntilBirthday, visitorDay } from "@zhipanda/my-panda";
import type { Route } from "next";
import Link from "next/link";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import section from "@/components/ui/page-section.module.css";
import type { NamedFace } from "@/features/panda-index/named-faces";
import type { PublicLocale } from "@/lib/locales";
import { useNow } from "@/lib/my-panda/my-panda-store";

import { newsCopy } from "./news-copy";
import styles from "./news-page.module.css";

const SHOWN = 6;

export interface BirthdayFace extends NamedFace {
  birthDate: string;
}

/** The next birthdays. `pandas` come in the order of their days on the server; the browser drops those that have passed. */
export function NewsBirthdays({ pandas, locale }: { pandas: readonly BirthdayFace[]; locale: PublicLocale }) {
  const t = newsCopy[locale];
  const now = useNow();
  const today = now && visitorDay(now);
  const next = today === null
    ? pandas.map((panda) => ({ ...panda, left: null }))
    : pandas.map((panda) => ({ ...panda, left: daysUntilBirthday(panda.birthDate, today) })).sort((left, right) => left.left - right.left);
  if (!pandas.length) return null;
  return (
    <section className={section.section} aria-labelledby="news-birthdays">
      <h2 id="news-birthdays">{t.birthdays}</h2>
      <ol className={styles.birthdays}>
        {next.slice(0, SHOWN).map((panda) => (
          <li key={panda.slug}>
            <Link href={`/${locale}/pandas/${panda.slug}` as Route}>
              <PandaFace src={panda.photo} focus={panda.focus} lazy className={styles.birthdayFace} />
              <time dateTime={panda.birthDate.slice(5)}>{t.day(panda.birthDate)}</time>
              <b>{panda.name}</b>
              <small>{panda.left === null ? "\u00a0" : panda.left === 0 ? t.today : t.inDays(panda.left)}</small>
              <small>{panda.left === null || today === null ? "\u00a0" : t.turning(new Date(today + panda.left * 86_400_000).getUTCFullYear() - Number(panda.birthDate.slice(0, 4)))}</small>
            </Link>
          </li>
        ))}
      </ol>
      <Link href={`/${locale}/birthdays` as Route} className={`${page.solid} ${styles.allBirthdays}`}><PandaIcon name="cake" />{t.allBirthdays}</Link>
    </section>
  );
}
