"use client";

/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useState, type CSSProperties } from "react";

import { PandaFace } from "@/components/ui/panda-face";
import type { PandaCard } from "@/features/my-panda/panda-card";
import { dayOfLife, daysUntilBirthday, likelyActivity, localDay, localTime } from "@/lib/my-panda/panda-day";
import { saveMyPanda, useMyPanda, useNow } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";

import { activityLabel, joinNames } from "./home-copy";
import styles from "./home-page.module.css";

const copy = {
  zh: {
    ask: "哪只是你的熊猫？",
    mine: (name: string) => `今天的${name}`,
    choose: "选一只熊猫",
    pick: "就是它",
    picked: (name: string) => `${name}是你的熊猫了`,
    open: (name: string) => `看看${name}`,
    change: "换一只",
    all: "从全部熊猫里选",
    livesAt: (place: string) => `住在${place}。`,
    mates: (names: string) => `和${names}同一天生日。`,
    born: "出生",
    age: "来到世上",
    days: (count: number) => `第 ${count.toLocaleString("en-US")} 天`,
    birthday: "下个生日",
    birthdayIn: (days: number) => (days ? `还有 ${days} 天` : "就是今天"),
    clock: (city: string) => `${city}现在`,
    doing: (activity: string) => `大概在${activity}`,
    credit: (name: string) => `摄影 ${name}`,
  },
  en: {
    ask: "Which panda is yours?",
    mine: (name: string) => `${name} today`,
    choose: "Choose a panda",
    pick: "This one",
    picked: (name: string) => `${name} is your panda now`,
    open: (name: string) => `Meet ${name}`,
    change: "Change panda",
    all: "Choose from all pandas",
    livesAt: (place: string) => `Lives at ${place}.`,
    mates: (names: string) => `Shares a birthday with ${names}.`,
    born: "Born",
    age: "In the world",
    days: (count: number) => `Day ${count.toLocaleString("en-US")}`,
    birthday: "Next birthday",
    birthdayIn: (days: number) => (days ? `${days} ${days === 1 ? "day" : "days"} to go` : "Today"),
    clock: (city: string) => `Now in ${city}`,
    doing: (activity: string) => `Probably ${activity}`,
    credit: (name: string) => `Photo: ${name}`,
  },
} as const;

async function fetchPandaCard(slug: string, locale: PublicLocale): Promise<PandaCard> {
  const response = await fetch(`/api/my-panda/${encodeURIComponent(slug)}?locale=${locale}`);
  if (!response.ok) throw new Error(`Panda card ${slug}: ${response.status}`);
  return response.json() as Promise<PandaCard>;
}

function birthDateLabel(birthDate: string, locale: PublicLocale): string {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(`${birthDate}T00:00:00Z`));
}

export function MyPandaHero({ locale, picks, pickOfTheDay }: { locale: PublicLocale; picks: PandaCard[]; pickOfTheDay: number }) {
  const t = copy[locale];
  const now = useNow();
  const mine = useMyPanda();
  const [selected, setSelected] = useState(pickOfTheDay);
  const [changing, setChanging] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const minePick = mine ? picks.find((pick) => pick.slug === mine.slug) : undefined;
  const mineCard = useQuery({
    queryKey: ["my-panda", mine?.slug, locale],
    queryFn: () => fetchPandaCard(mine!.slug, locale),
    enabled: Boolean(mine) && !minePick,
    staleTime: 5 * 60_000,
  });
  const chosen = minePick ?? mineCard.data;
  const showingMine = Boolean(chosen) && !changing;
  const panda = showingMine && chosen ? chosen : picks[selected]!;
  const today = now ? localDay(now, panda.timeZone ?? "Asia/Shanghai") : null;
  const time = now && panda.timeZone ? localTime(now, panda.timeZone) : null;
  const line = [
    panda.placeName ? t.livesAt(panda.placeName) : null,
    panda.birthdayMates.length ? t.mates(joinNames(panda.birthdayMates.map((mate) => mate.name), locale)) : null,
  ].filter(Boolean).join(locale === "zh" ? "" : " ");

  function choose() {
    saveMyPanda({
      slug: panda.slug,
      nameZh: panda.nameZh,
      nameEn: panda.nameEn,
      photo: panda.photo?.src ?? null,
      focus: panda.focus,
    });
    setChanging(false);
    setAnnouncement(t.picked(panda.name));
  }

  return (
    <section
      className={styles.hero}
      style={panda.ground ? { "--ground": panda.ground } as CSSProperties : undefined}
      aria-labelledby="home-title"
      data-mine={showingMine ? "" : undefined}
    >
      <figure className={styles.heroPhoto}>
        {panda.photo ? (
          <img
            key={panda.slug}
            src={panda.photo.src}
            alt={panda.name}
            fetchPriority="high"
            decoding="async"
            style={panda.focus ? { objectPosition: `${panda.focus.x}% ${panda.focus.y}%` } : undefined}
          />
        ) : null}
        {panda.photo?.credit ? <figcaption>{t.credit(panda.photo.credit)}</figcaption> : null}
      </figure>

      <div className={styles.heroBody}>
        <h1 id="home-title">{showingMine ? t.mine(panda.name) : t.ask}</h1>
        {showingMine ? null : (
          <div className={styles.faces} role="group" aria-label={t.choose}>
            {picks.map((pick, index) => (
              <button
                key={pick.slug}
                type="button"
                aria-label={pick.name}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
              >
                {pick.photo ? <PandaFace src={pick.photo.src} focus={pick.focus} className={styles.face} /> : pick.name}
              </button>
            ))}
          </div>
        )}

        <div className={styles.heroPanda}>
          <p className={styles.heroName} data-long={panda.name.length > 4 ? "" : undefined}>{panda.name}</p>
          {line ? <p className={styles.heroLine}>{line}</p> : null}
          <dl className={styles.heroFacts}>
            {panda.birthDate && today === null ? (
              <div><dt>{t.born}</dt><dd><b>{birthDateLabel(panda.birthDate, locale)}</b></dd></div>
            ) : null}
            {panda.birthDate && today !== null ? (
              <>
                <div><dt>{t.age}</dt><dd><b>{t.days(dayOfLife(panda.birthDate, today))}</b></dd></div>
                <div><dt>{t.birthday}</dt><dd><b>{t.birthdayIn(daysUntilBirthday(panda.birthDate, today))}</b></dd></div>
              </>
            ) : null}
            {time && panda.city ? (
              <div>
                <dt>{t.clock(panda.city)}</dt>
                <dd><b>{time}</b><span>{t.doing(activityLabel[locale][likelyActivity(time)])}</span></dd>
              </div>
            ) : null}
          </dl>
          <div className={styles.heroActions}>
            {showingMine ? (
              <>
                <Link href={panda.href as Route} className={styles.primary}>{t.open(panda.name)}</Link>
                <button type="button" className={styles.quiet} onClick={() => setChanging(true)}>{t.change}</button>
              </>
            ) : (
              <>
                <button type="button" className={styles.primary} onClick={choose}>{t.pick}</button>
                <Link href={panda.href as Route} className={styles.quiet}>{t.open(panda.name)}</Link>
                <Link href={`/${locale}/pandas` as Route} className={styles.quiet}>{t.all}</Link>
              </>
            )}
          </div>
        </div>
        <p className="sr-only" role="status">{announcement}</p>
      </div>
    </section>
  );
}
