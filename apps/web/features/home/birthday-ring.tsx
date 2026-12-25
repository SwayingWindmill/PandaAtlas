"use client";

import type { Route } from "next";
import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";

import { daysUntilBirthday, localDay } from "@/lib/my-panda/panda-day";
import { useNow } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";

import type { BirthdayPanda } from "./home-view-model";
import styles from "./home-page.module.css";

// A leap year, so 29 February has its own place on the ring.
const RING_YEAR = 2024;
const RING_DAYS = 366;
const INNER_RADIUS = 178;
const MARK_LENGTH = 8;
const MARK_STEP = 13;
const NAMES_SHOWN = 4;

const copy = {
  zh: {
    title: "哪只熊猫和你同一天生日？",
    ring: "一圈是一年，每一道是一只熊猫的生日，多数在七月到九月",
    month: "月",
    day: "日",
    monthOption: (month: number) => `${month} 月`,
    dayOption: (day: number) => `${day} 日`,
    date: (month: number, day: number) => `${month}月${day}日`,
    today: (names: ReactNode) => <>今天是{names}的生日。</>,
    next: (names: ReactNode, days: number) => <>下一个过生日的是{names}，还有 {days} 天。</>,
    yours: (names: ReactNode) => <>你和{names}同一天生日。</>,
    near: (names: ReactNode, days: number) => <>资料里还没有这天出生的熊猫。离你最近的是{names}，只差 {days} 天。</>,
    deceased: "（已离世）",
    more: (count: number) => `等 ${count} 只`,
    calendar: "翻翻熊猫日历",
  },
  en: {
    title: "Which panda shares your birthday?",
    ring: "The circle is a year. Each mark is one panda's birthday; most fall between July and September",
    month: "Month",
    day: "Day",
    monthOption: (month: number) => new Date(Date.UTC(RING_YEAR, month - 1, 1)).toLocaleString("en", { month: "long", timeZone: "UTC" }),
    dayOption: (day: number) => String(day),
    date: (month: number, day: number) => new Date(Date.UTC(RING_YEAR, month - 1, day)).toLocaleString("en", { month: "short", day: "numeric", timeZone: "UTC" }),
    today: (names: ReactNode) => <>Happy birthday today to {names}.</>,
    next: (names: ReactNode, days: number) => <>Next birthday: {names}, in {days} {days === 1 ? "day" : "days"}.</>,
    yours: (names: ReactNode) => <>You share your birthday with {names}.</>,
    near: (names: ReactNode, days: number) => <>No panda in our records was born on this day. The closest is {names}, {days} {days === 1 ? "day" : "days"} away.</>,
    deceased: " (deceased)",
    more: (count: number) => ` and others, ${count} in all`,
    calendar: "Open the panda calendar",
  },
} as const;

function dayIndex(key: string): number {
  return Math.round((Date.UTC(RING_YEAR, Number(key.slice(0, 2)) - 1, Number(key.slice(3))) - Date.UTC(RING_YEAR, 0, 1)) / 86_400_000);
}

function dayKey(month: number, day: number): string {
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function marks(key: string, count: number): string {
  const angle = (dayIndex(key) / RING_DAYS) * 2 * Math.PI;
  const at = (radius: number) => `${(radius * Math.sin(angle)).toFixed(1)} ${(-radius * Math.cos(angle)).toFixed(1)}`;
  return Array.from({ length: count }, (_, index) => {
    const start = INNER_RADIUS + index * MARK_STEP;
    return `M${at(start)}L${at(start + MARK_LENGTH)}`;
  }).join("");
}

export function BirthdayRing({ locale, birthdays }: { locale: PublicLocale; birthdays: Record<string, BirthdayPanda[]> }) {
  const t = copy[locale];
  const now = useNow();
  const [picked, setPicked] = useState<{ month: number; day: number } | null>(null);

  const today = now ? new Date(localDay(now, Intl.DateTimeFormat().resolvedOptions().timeZone)) : null;
  // The server does not know the visitor's date; it shows the start of the birth season instead.
  const { month, day } = picked ?? (today ? { month: today.getUTCMonth() + 1, day: today.getUTCDate() } : { month: 7, day: 1 });
  const key = dayKey(month, day);
  const keys = Object.keys(birthdays);
  if (!keys.length) return null;

  const born = birthdays[key];
  // The visitor's date has no year, so this distance is measured on the ring.
  const apart = (other: string) => {
    const distance = Math.abs(dayIndex(other) - dayIndex(key));
    return Math.min(distance, RING_DAYS - distance);
  };
  const closest = (days: string[], distance: (other: string) => number) => days.reduce((best, other) => (distance(other) < distance(best) ? other : best));

  const names = (pandas: BirthdayPanda[]) => (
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
      if (born) return t.yours(names(born));
      const near = closest(keys, apart);
      return t.near(names(birthdays[near]!), apart(near));
    }
    if (!today) return null;
    // Only pandas known to be alive have a birthday to look forward to.
    const living = (other: string) => birthdays[other]!.filter((panda) => panda.status === "alive");
    const livingDays = keys.filter((other) => living(other).length);
    if (!livingDays.length) return null;
    const daysUntil = (other: string) => daysUntilBirthday(`${RING_YEAR}-${other}`, today.getTime());
    const next = closest(livingDays, daysUntil);
    return daysUntil(next) ? t.next(names(living(next)), daysUntil(next)) : t.today(names(living(next)));
  }

  const daysInMonth = new Date(Date.UTC(RING_YEAR, month, 0)).getUTCDate();

  return (
    <section className={styles.birthday} aria-labelledby="home-birthday">
      <div>
        <h2 id="home-birthday">{t.title}</h2>
        <div className={styles.dateFields}>
          <select
            aria-label={t.month}
            value={month}
            onChange={(event) => {
              const nextMonth = Number(event.target.value);
              setPicked({ month: nextMonth, day: Math.min(day, new Date(Date.UTC(RING_YEAR, nextMonth, 0)).getUTCDate()) });
            }}
          >
            {Array.from({ length: 12 }, (_, index) => <option key={index} value={index + 1}>{t.monthOption(index + 1)}</option>)}
          </select>
          <select aria-label={t.day} value={day} onChange={(event) => setPicked({ month, day: Number(event.target.value) })}>
            {Array.from({ length: daysInMonth }, (_, index) => <option key={index} value={index + 1}>{t.dayOption(index + 1)}</option>)}
          </select>
        </div>
        <p className={styles.birthdayAnswer} aria-live="polite">{answer()}</p>
        <Link href={`/${locale}/moments` as Route} className={styles.solid}>{t.calendar}</Link>
      </div>
      <svg viewBox="-345 -345 690 690" className={styles.ring} role="img" aria-label={t.ring}>
        <g style={{ transform: `rotate(${(-360 * dayIndex(key)) / RING_DAYS}deg)` }}>
          <path d={keys.map((other) => marks(other, birthdays[other]!.length)).join("")} />
          {born ? <path data-selected="" d={marks(key, born.length)} /> : null}
        </g>
        <text textAnchor="middle" dominantBaseline="central">{t.date(month, day)}</text>
      </svg>
    </section>
  );
}
