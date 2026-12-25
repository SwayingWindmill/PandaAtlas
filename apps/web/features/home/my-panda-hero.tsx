"use client";

/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PandaCard } from "@/features/my-panda/panda-card";
import { dayOfLife, daysUntilBirthday, likelyActivity, localDay, localTime } from "@/lib/my-panda/panda-day";
import { forgetMyPanda, saveMyPanda, useMyPanda, useNow, type MyPanda } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";

import { activityLabel, joinNames } from "./home-copy";
import styles from "./home-page.module.css";

const copy = {
  zh: {
    ask: "哪只是你的熊猫？",
    mine: (name: string) => `今天的${name}`,
    kept: (name: string) => `你的${name}`,
    lost: (name: string) => `找不到${name}的资料了，再选一只吧`,
    status: "生活状态",
    deceased: "已离世",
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
    kept: (name: string) => `Your ${name}`,
    lost: (name: string) => `We no longer have a page for ${name}. Choose another panda.`,
    status: "Life status",
    deceased: "Deceased",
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

/** The card, or null when the panda is no longer published. */
async function fetchPandaCard(slug: string, locale: PublicLocale): Promise<PandaCard | null> {
  const response = await fetch(`/api/my-panda/${encodeURIComponent(slug)}?locale=${locale}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Panda card ${slug}: ${response.status}`);
  return response.json() as Promise<PandaCard>;
}

function toMyPanda({ slug, nameZh, nameEn, photo, focus }: PandaCard): MyPanda {
  return { slug, nameZh, nameEn, photo: photo?.src ?? null, focus };
}

/** What this browser remembers about the chosen panda, shown until its card arrives or when it cannot. */
function rememberedCard(mine: MyPanda, locale: PublicLocale): PandaCard {
  return {
    id: mine.slug,
    slug: mine.slug,
    name: locale === "zh" ? mine.nameZh : mine.nameEn,
    nameZh: mine.nameZh,
    nameEn: mine.nameEn,
    href: `/${locale}/pandas/${mine.slug}`,
    status: "unknown",
    birthDate: null,
    placeSlug: null,
    placeName: null,
    city: null,
    timeZone: null,
    birthdayMates: [],
    // The stored photo has no photographer with it, so it stays out of the large frame.
    photo: null,
    focus: null,
    ground: null,
  };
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
  const [notice, setNotice] = useState<{ text: string; visible: boolean } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const minePick = mine ? picks.find((pick) => pick.slug === mine.slug) : undefined;
  const mineCard = useQuery({
    queryKey: ["my-panda", mine?.slug, locale],
    queryFn: async () => {
      const card = await fetchPandaCard(mine!.slug, locale);
      if (!card && forgetMyPanda(mine!.slug)) {
        setNotice({ text: t.lost(locale === "zh" ? mine!.nameZh : mine!.nameEn), visible: true });
      }
      return card;
    },
    enabled: Boolean(mine) && !minePick,
    staleTime: 5 * 60_000,
  });
  const published = minePick ?? mineCard.data;

  // The header shows the stored name and photo on every page, so they follow what is published.
  useEffect(() => {
    if (!mine || !published) return;
    const fresh = toMyPanda(published);
    if (JSON.stringify(fresh) !== JSON.stringify(mine)) saveMyPanda(fresh);
  }, [mine, published]);

  const chosen = mine ? published ?? rememberedCard(mine, locale) : null;
  const showingMine = chosen !== null && !changing;
  const panda = showingMine ? chosen : picks[selected]!;
  const alive = panda.status === "alive";
  const today = now && alive ? localDay(now, panda.timeZone ?? "Asia/Shanghai") : null;
  const time = now && alive && panda.timeZone ? localTime(now, panda.timeZone) : null;
  const line = [
    alive && panda.placeName ? t.livesAt(panda.placeName) : null,
    alive && panda.birthdayMates.length ? t.mates(joinNames(panda.birthdayMates.map((mate) => mate.name), locale)) : null,
  ].filter(Boolean).join(locale === "zh" ? "" : " ");

  function choose() {
    saveMyPanda(toMyPanda(panda));
    setChanging(false);
    setNotice({ text: t.picked(panda.name), visible: false });
    // The pressed button is about to go away; the heading takes the keyboard focus over.
    headingRef.current?.focus();
  }

  function change() {
    setChanging(true);
    setNotice(null);
    headingRef.current?.focus();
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
        <h1 id="home-title" ref={headingRef} tabIndex={-1}>{!showingMine ? t.ask : alive ? t.mine(panda.name) : t.kept(panda.name)}</h1>
        <p className={notice?.visible ? styles.heroNotice : "sr-only"} role="status">{notice?.text}</p>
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
              <div><dt><PandaIcon name="cake" />{t.born}</dt><dd><b>{birthDateLabel(panda.birthDate, locale)}</b></dd></div>
            ) : null}
            {panda.birthDate && today !== null ? (
              <>
                <div><dt><PandaIcon name="days" />{t.age}</dt><dd><b>{t.days(dayOfLife(panda.birthDate, today))}</b></dd></div>
                <div><dt><PandaIcon name="cake" />{t.birthday}</dt><dd><b>{t.birthdayIn(daysUntilBirthday(panda.birthDate, today))}</b></dd></div>
              </>
            ) : null}
            {panda.status === "deceased" ? (
              <div><dt>{t.status}</dt><dd><b>{t.deceased}</b></dd></div>
            ) : null}
            {time && panda.city ? (
              <div>
                <dt><PandaIcon name="pin" />{t.clock(panda.city)}</dt>
                <dd><b>{time}</b><span className={styles.heroDoing}><PandaIcon name={likelyActivity(time)} />{t.doing(activityLabel[locale][likelyActivity(time)])}</span></dd>
              </div>
            ) : null}
          </dl>
          <div className={styles.heroActions}>
            {showingMine ? (
              <>
                <Link href={panda.href as Route} className={page.primary}>{t.open(panda.name)}</Link>
                <button type="button" className={page.quiet} onClick={change}>{t.change}</button>
              </>
            ) : (
              <>
                <button type="button" className={page.primary} onClick={choose}><PandaIcon name="heart" />{t.pick}</button>
                <Link href={panda.href as Route} className={page.quiet}>{t.open(panda.name)}</Link>
                <Link href={`/${locale}/pandas` as Route} className={page.quiet}>{t.all}</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
