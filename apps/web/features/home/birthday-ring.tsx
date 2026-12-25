"use client";

import type { Route } from "next";
import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { dateCopy } from "@/features/birthdays/birthday-copy";
import {
  closestBirthday,
  dayKeyOf,
  daysApart,
  parseDayKey,
  upcomingBirthdays,
  type BirthdayPanda,
  type Birthdays,
} from "@/features/birthdays/birthdays";
import { DateFields } from "@/features/birthdays/date-fields";
import { YearRing } from "@/features/birthdays/year-ring";
import { useNow } from "@/lib/my-panda/my-panda-store";
import { visitorDay } from "@/lib/my-panda/panda-day";
import type { PublicLocale } from "@/lib/locales";

import styles from "./home-page.module.css";

const NAMES_SHOWN = 4;

const copy = {
  zh: {
    title: "哪只熊猫和你同一天生日？",
    ring: "一圈是一年，每一道是一只熊猫的生日，多数在七月到九月",
    today: (names: ReactNode) => <>今天是{names}的生日。</>,
    next: (names: ReactNode, days: number) => <>下一个过生日的是{names}，还有 {days} 天。</>,
    yours: (names: ReactNode) => <>你和{names}同一天生日。</>,
    near: (names: ReactNode, days: number) => <>资料里还没有这天出生的熊猫。离你最近的是{names}，只差 {days} 天。</>,
    deceased: "（已离世）",
    more: (count: number) => `等 ${count} 只`,
    all: "看全年的熊猫生日",
  },
  en: {
    title: "Which panda shares your birthday?",
    ring: "The circle is a year. Each mark is one panda's birthday; most fall between July and September",
    today: (names: ReactNode) => <>Happy birthday today to {names}.</>,
    next: (names: ReactNode, days: number) => <>Next birthday: {names}, in {days} {days === 1 ? "day" : "days"}.</>,
    yours: (names: ReactNode) => <>You share your birthday with {names}.</>,
    near: (names: ReactNode, days: number) => <>No panda in our records was born on this day. The closest is {names}, {days} {days === 1 ? "day" : "days"} away.</>,
    deceased: " (deceased)",
    more: (count: number) => ` and others, ${count} in all`,
    all: "See a year of panda birthdays",
  },
} as const;

export function BirthdayRing({ locale, birthdays }: { locale: PublicLocale; birthdays: Birthdays }) {
  const t = copy[locale];
  const now = useNow();
  const [picked, setPicked] = useState<string | null>(null);

  const today = now ? visitorDay(now) : null;
  // The server does not know the visitor's date; it shows the start of the birth season instead.
  const key = picked ?? (today === null ? "07-01" : dayKeyOf(today));
  const { month, day } = parseDayKey(key)!;
  const closest = closestBirthday(birthdays, key);
  if (!closest) return null;

  const names = (pandas: readonly BirthdayPanda[]) => (
    <>
      {pandas.slice(0, NAMES_SHOWN).map((panda, index) => (
        <Fragment key={panda.slug}>
          {index ? (locale === "zh" ? "、" : ", ") : null}
          <Link href={`/${locale}/pandas/${panda.slug}` as Route}>{panda.name}</Link>
          {panda.status === "deceased" ? t.deceased : null}
        </Fragment>
      ))}
      {pandas.length > NAMES_SHOWN ? t.more(pandas.length) : null}
    </>
  );

  function answer(): ReactNode {
    if (picked) {
      return closest === picked ? t.yours(names(birthdays[picked]!)) : t.near(names(birthdays[closest!]!), daysApart(closest!, picked));
    }
    const next = today === null ? undefined : upcomingBirthdays(birthdays, today, 1)[0];
    if (!next) return null;
    return next.daysLeft ? t.next(names(next.pandas), next.daysLeft) : t.today(names(next.pandas));
  }

  return (
    <section className={styles.birthday} aria-labelledby="home-birthday">
      <div>
        <h2 id="home-birthday">{t.title}</h2>
        <div className={styles.dateFields}>
          <DateFields locale={locale} month={month} day={day} onPick={setPicked} />
        </div>
        <p className={styles.birthdayAnswer} aria-live="polite">{answer()}</p>
        <Link href={`/${locale}/birthdays${picked ? `#${picked}` : ""}` as Route} className={page.solid}>
          <PandaIcon name="cake" />{t.all}
        </Link>
      </div>
      <YearRing birthdays={birthdays} day={key} label={t.ring}>
        <text className={styles.ringDate} textAnchor="middle" dominantBaseline="central">{dateCopy[locale].date(month, day)}</text>
      </YearRing>
    </section>
  );
}
