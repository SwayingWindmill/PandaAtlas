"use client";

/* eslint-disable @next/next/no-img-element -- the shared picture is drawn in this browser. */

import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import { useFocusTransition } from "@/components/ui/use-focus-return";
import { requestJson } from "@/lib/api/request";
import type { PublicLocale } from "@/lib/locales";
import type { PhotoFocus } from "@zhipanda/my-panda";
import { useNow } from "@/lib/my-panda/my-panda-store";
import { visitorDay } from "@zhipanda/my-panda";

import { dateCopy } from "./birthday-copy";
import styles from "./birthday-page.module.css";
import {
  birthdayCount,
  closestBirthday,
  dayKeyOf,
  daysApart,
  followingBirthday,
  monthCount,
  parseDayKey,
  upcomingBirthdays,
  type BirthdayPanda,
  type Birthdays,
} from "./birthdays";
import { DateFields } from "./date-fields";
import { drawBirthdayImage } from "./share-image";
import { useDayInAddress } from "./use-day-in-address";
import { YearRing } from "./year-ring";

const UPCOMING_DAYS = 8;
const NAMES_ON_PICTURE = 3;

export interface BirthdayPhoto {
  src: string;
  focus: PhotoFocus | null;
  /** Commercial use is not confirmed yet (issue #961): shown on the day the visitor chose, not where the page picks the day. */
  onChoiceOnly: boolean;
}

export type BirthdayPhotos = Record<string, BirthdayPhoto>;

const copy = {
  zh: {
    title: "你的生日是",
    today: "先选你的生日。今天过生日的熊猫：",
    next: (date: string) => `先选你的生日。下一个过生日的在${date}：`,
    choose: "先选你的生日。",
    yours: (count: number) => `有 ${count} 只熊猫和你同一天生日`,
    near: (date: string, days: number) => `资料里还没有这天出生的熊猫。最近的在${date}，只差 ${days} 天：`,
    year: (year: number) => `${year} 年`,
    deceased: "已离世",
    monthNone: (month: number, total: number) => `资料里 ${total} 只知道生日的熊猫，没有一只生在 ${month} 月。`,
    monthSome: (month: number, count: number, total: number) => `${total} 只知道生日的熊猫里，${count} 只生在 ${month} 月。`,
    ring: "一圈是一年，每一道是一只熊猫的生日",
    count: "只熊猫在这天出生",
    mineIsToday: "我就是今天生日",
    makePicture: "做成分享图",
    drawing: "正在画…",
    pictureFailed: "图没画出来，再试一次",
    picture: "分享图",
    savePicture: "保存图片",
    holdPicture: "手机上长按图片也能保存或发给朋友。",
    backToRing: "看回全年",
    skip: "下一个有熊猫的日子",
    shareYours: (names: readonly string[], more: number) => `我和${names.join("、")}${more ? `等 ${names.length + more} 只熊猫` : ""}同一天生日`,
    shareNear: (names: string, days: number) => `我和${names}的生日只差 ${days} 天`,
    upcoming: "接下来谁过生日",
    isToday: "今天",
    daysLeft: (days: number) => `还有 ${days} 天`,
    turning: (age: number) => `${age} 岁`,
    calendar: "翻翻熊猫日历",
  },
  en: {
    title: "Your birthday is",
    today: "Choose your birthday. Having theirs today:",
    next: (date: string) => `Choose your birthday. The next panda birthday is on ${date}:`,
    choose: "Choose your birthday.",
    yours: (count: number) => (count === 1 ? "One panda shares your birthday" : `${count} pandas share your birthday`),
    near: (date: string, days: number) => `No panda in our records was born on this day. The closest is ${date}, ${days} ${days === 1 ? "day" : "days"} away:`,
    year: (year: number) => String(year),
    deceased: "deceased",
    monthNone: (month: number, total: number) => `Of the ${total} pandas whose birthday we know, none was born in ${dateCopy.en.monthOption(month)}.`,
    monthSome: (month: number, count: number, total: number) => `Of the ${total} pandas whose birthday we know, ${count} ${count === 1 ? "was" : "were"} born in ${dateCopy.en.monthOption(month)}.`,
    ring: "The circle is a year. Each mark is one panda's birthday",
    count: "born on this day",
    mineIsToday: "Mine is today",
    makePicture: "Make a picture to share",
    drawing: "Drawing…",
    pictureFailed: "The picture did not come out. Try again.",
    picture: "Picture to share",
    savePicture: "Save the picture",
    holdPicture: "On a phone, you can also press and hold the picture to save or send it.",
    backToRing: "Back to the year",
    skip: "Next day with a panda",
    shareYours: (names: readonly string[], more: number) =>
      `I share my birthday with ${new Intl.ListFormat("en").format(more ? [...names, `${more} more ${more === 1 ? "panda" : "pandas"}`] : names)}`,
    shareNear: (names: string, days: number) => `My birthday is ${days} ${days === 1 ? "day" : "days"} from ${names}'s`,
    upcoming: "Whose birthday is next",
    isToday: "Today",
    daysLeft: (days: number) => `in ${days} ${days === 1 ? "day" : "days"}`,
    turning: (age: number) => `turns ${age}`,
    calendar: "Open the panda calendar",
  },
} as const;

function dateLabel(key: string, locale: PublicLocale): string {
  const { month, day } = parseDayKey(key)!;
  return dateCopy[locale].date(month, day);
}

function shareText(locale: PublicLocale, day: string, shown: string, born: readonly BirthdayPanda[]): string {
  const t = copy[locale];
  const named = born.slice(0, NAMES_ON_PICTURE).map((panda) => panda.name);
  return shown === day ? t.shareYours(named, born.length - named.length) : t.shareNear(named[0]!, daysApart(shown, day));
}

export function BirthdayPage({ locale, birthdays }: { locale: PublicLocale; birthdays: Birthdays }) {
  const t = copy[locale];
  const now = useNow();
  const [picked, pick] = useDayInAddress();
  const [picture, setPicture] = useState<{ day: string; url: string } | null>(null);
  const [drawing, setDrawing] = useState<"idle" | "busy" | "failed">("idle");

  const today = now ? visitorDay(now) : null;
  const upcoming = today === null ? [] : upcomingBirthdays(birthdays, today, UPCOMING_DAYS);
  const next = upcoming[0];
  // The server does not know the visitor's date; it shows the start of the birth season instead.
  const day = picked ?? (today === null ? "07-01" : dayKeyOf(today));
  const { month, day: dayOfMonth } = parseDayKey(day)!;
  // Before a choice the page introduces the next panda to have a birthday; after it, the closest one.
  const shown = picked ? closestBirthday(birthdays, picked) : next?.key ?? null;
  const born: readonly BirthdayPanda[] = !shown ? [] : picked ? birthdays[shown]! : next!.pandas;
  const total = birthdayCount(birthdays);
  const inMonth = monthCount(birthdays, month);

  const photos = useQuery({
    queryKey: ["birthday-photos", shown],
    queryFn: () => requestJson<BirthdayPhotos>(`/api/birthdays?day=${shown}`),
    enabled: shown !== null,
    staleTime: Infinity,
  }).data;

  const pictureUrl = picture?.url;
  useEffect(() => () => {
    if (pictureUrl) URL.revokeObjectURL(pictureUrl);
  }, [pictureUrl]);
  const pictureShown = picture !== null && picture.day === picked;

  // The button that was pressed makes way for another one; the keyboard focus moves there.
  const saveRef = useRef<HTMLAnchorElement>(null);
  const makeRef = useRef<HTMLButtonElement>(null);
  const [returns, setReturns] = useState(0);
  useFocusTransition(saveRef, pictureUrl, picture !== null);
  useFocusTransition(makeRef, returns, returns > 0);

  function choose(key: string) {
    setDrawing("idle");
    pick(key);
  }

  async function makePicture() {
    if (!picked || !shown || drawing === "busy") return;
    setDrawing("busy");
    try {
      const blob = await drawBirthdayImage({ locale, birthdays, day: picked, marked: shown, text: shareText(locale, picked, shown, born) });
      setPicture({ day: picked, url: URL.createObjectURL(blob) });
      setDrawing("idle");
    } catch {
      setDrawing("failed");
    }
  }

  function lead(): string {
    if (picked && shown) return shown === picked ? t.yours(born.length) : t.near(dateLabel(shown, locale), daysApart(shown, picked));
    if (!next) return t.choose;
    return next.daysLeft ? t.next(dateLabel(next.key, locale)) : t.today;
  }

  return (
    <div className={page.page}>
      <section className={styles.top} aria-labelledby="birthday-title">
        <div className={styles.ask}>
          <h1 id="birthday-title">{t.title}</h1>
          <div className={styles.fields} role="group" aria-labelledby="birthday-title">
            <DateFields locale={locale} month={month} day={dayOfMonth} onPick={choose} />
          </div>
          <div className={styles.answer} aria-live="polite">
            <p>{lead()}</p>
            <ul className={styles.pandas} data-many={born.length > 4 ? "" : undefined}>
              {born.map((panda) => {
                const published = photos?.[panda.slug];
                const photo = published && (shown === picked || !published.onChoiceOnly) ? published : null;
                return (
                  <li key={panda.slug}>
                    <Link href={`/${locale}/pandas/${panda.slug}` as Route}>
                      {photo ? <PandaFace src={photo.src} focus={photo.focus} className={styles.face} /> : <ZhiPandaMark className={styles.face} />}
                      <span>
                        <strong>{panda.name}</strong>
                        <small>{t.year(panda.year)}{panda.status === "deceased" ? (locale === "zh" ? `，${t.deceased}` : `, ${t.deceased}`) : ""}</small>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {picked ? <p className={styles.monthNote}>{inMonth ? t.monthSome(month, inMonth, total) : t.monthNone(month, total)}</p> : null}
          </div>
          <div className={styles.actions}>
            {pictureShown ? (
              <a ref={saveRef} href={picture.url} download={`zhipanda-${picture.day}.png`} className={page.solid}><PandaIcon name="download" />{t.savePicture}</a>
            ) : picked ? (
              <button ref={makeRef} type="button" className={page.solid} aria-disabled={drawing === "busy"} onClick={makePicture}>
                <PandaIcon name="share" />{drawing === "busy" ? t.drawing : t.makePicture}
              </button>
            ) : today !== null ? (
              // The fields already show today, so choosing it there changes nothing.
              <button type="button" className={page.solid} onClick={() => choose(dayKeyOf(today))}><PandaIcon name="cake" />{t.mineIsToday}</button>
            ) : null}
            <button type="button" className={styles.skip} onClick={() => choose(followingBirthday(birthdays, day)!)}><PandaIcon name="skip" />{t.skip}</button>
            {pictureShown ? (
              <button
                type="button"
                className={page.quiet}
                onClick={() => {
                  setPicture(null);
                  setReturns(returns + 1);
                }}
              >
                {t.backToRing}
              </button>
            ) : null}
          </div>
          <p role="status" className={styles.pictureNote}>
            {pictureShown ? t.holdPicture : drawing === "failed" ? t.pictureFailed : null}
          </p>
        </div>
        <div className={styles.year}>
          {pictureShown ? (
            <img src={picture.url} alt={`${t.picture}: ${shareText(locale, picture.day, shown!, born)}`} className={styles.picture} />
          ) : (
            <YearRing birthdays={birthdays} day={day} label={t.ring}>
              <text className={styles.ringCount} y="-8" textAnchor="middle">{birthdays[day]?.length ?? 0}</text>
              <text className={styles.ringNote} y="40" textAnchor="middle">{t.count}</text>
            </YearRing>
          )}
        </div>
      </section>

      <section className={styles.upcoming} aria-labelledby="birthday-upcoming">
        <h2 id="birthday-upcoming">{t.upcoming}</h2>
        <ol>
          {upcoming.map((item) => (
            <li key={item.key} data-today={item.daysLeft ? undefined : ""}>
              <span className={styles.when}>
                <b>{dateLabel(item.key, locale)}</b>
                <small>{item.daysLeft ? t.daysLeft(item.daysLeft) : <><PandaIcon name="cake" />{t.isToday}</>}</small>
              </span>
              <ul>
                {item.pandas.map((panda) => (
                  <li key={panda.slug}>
                    <Link href={`/${locale}/pandas/${panda.slug}` as Route}>{panda.name}</Link>
                    <small>{t.turning(panda.turning)}</small>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <Link href={`/${locale}/moments` as Route} className={page.solid}><PandaIcon name="days" />{t.calendar}</Link>
      </section>
    </div>
  );
}
