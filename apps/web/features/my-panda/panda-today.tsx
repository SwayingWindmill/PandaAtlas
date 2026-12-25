"use client";

import { DoubtMark } from "@/components/ui/doubt-mark";
import { PandaIcon } from "@/components/ui/panda-icon";
import { type Doubt, dayOfLife, daysUntilBirthday, likelyActivity, localDay, localTime, yearsOld, type PandaActivity } from "@zhipanda/my-panda";
import { useNow } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";
import type { PandaStatus } from "@/lib/types";

import styles from "./panda-today.module.css";

export const activityLabel: Record<PublicLocale, Record<PandaActivity, string>> = {
  zh: { eating: "吃竹子", resting: "睡觉", playing: "闲逛" },
  en: { eating: "eating bamboo", resting: "asleep", playing: "wandering about" },
};

const copy = {
  zh: {
    status: "生活状态",
    alive: "健在",
    deceased: "已离世",
    died: "离世",
    born: "出生",
    age: "来到世上",
    days: (count: number) => `第 ${count.toLocaleString("en-US")} 天`,
    years: (count: number) => `${count} 岁`,
    birthday: "下个生日",
    birthdayIn: (days: number) => (days ? `还有 ${days} 天` : "就是今天"),
    clock: (city: string | null) => (city ? `${city}现在` : "当地时间"),
    doing: (activity: string) => `大概在${activity}`,
  },
  en: {
    status: "Life status",
    alive: "Alive",
    deceased: "Deceased",
    died: "Died",
    born: "Born",
    age: "In the world",
    days: (count: number) => `Day ${count.toLocaleString("en-US")}`,
    years: (count: number) => `${count} ${count === 1 ? "year" : "years"} old`,
    birthday: "Next birthday",
    birthdayIn: (days: number) => (days ? `${days} ${days === 1 ? "day" : "days"} to go` : "Today"),
    clock: (city: string | null) => (city ? `Now in ${city}` : "Local time"),
    doing: (activity: string) => `Probably ${activity}`,
  },
} as const;

function longDate(date: string, locale: PublicLocale): string {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(`${date}T00:00:00Z`));
}

/** How old a panda is today, when its birthday comes and what time it is there. Only a living panda has a today. */
export function PandaToday({ locale, status, statusDoubt = null, birthDate, birthDoubt = null, deathDate = null, city = null, timeZone }: {
  locale: PublicLocale;
  status: PandaStatus;
  statusDoubt?: Doubt;
  birthDate: string | null;
  birthDoubt?: Doubt;
  deathDate?: string | null;
  /** Named beside the clock, where nothing else on the page says where it is. */
  city?: string | null;
  timeZone: string | null;
}) {
  const t = copy[locale];
  const now = useNow();
  const alive = status === "alive";
  const today = now && alive ? localDay(now, timeZone ?? "Asia/Shanghai") : null;
  const time = now && alive && timeZone ? localTime(now, timeZone) : null;
  const lived = birthDate && deathDate ? yearsOld(birthDate, Date.parse(`${deathDate}T00:00:00Z`)) : null;

  return (
    <dl className={styles.facts}>
      {alive && statusDoubt ? (
        <div><dt>{t.status}</dt><dd><b>{t.alive}</b><DoubtMark doubt={statusDoubt} locale={locale} /></dd></div>
      ) : null}
      {birthDate && today === null ? (
        <div><dt><PandaIcon name="cake" />{t.born}</dt><dd><b>{longDate(birthDate, locale)}</b><DoubtMark doubt={birthDoubt} locale={locale} /></dd></div>
      ) : null}
      {birthDate && today !== null ? (
        <>
          <div>
            <dt><PandaIcon name="days" />{t.age}</dt>
            <dd><b>{t.days(dayOfLife(birthDate, today))}</b><span>{t.years(yearsOld(birthDate, today))}</span></dd>
          </div>
          <div><dt><PandaIcon name="cake" />{t.birthday}</dt><dd><b>{t.birthdayIn(daysUntilBirthday(birthDate, today))}</b><DoubtMark doubt={birthDoubt} locale={locale} /></dd></div>
        </>
      ) : null}
      {status === "deceased" ? (
        <div>
          <dt>{deathDate ? t.died : t.status}</dt>
          <dd><b>{deathDate ? longDate(deathDate, locale) : t.deceased}</b><DoubtMark doubt={statusDoubt} locale={locale} />{lived === null ? null : <span>{t.years(lived)}</span>}</dd>
        </div>
      ) : null}
      {time ? (
        <div>
          <dt><PandaIcon name="pin" />{t.clock(city)}</dt>
          <dd><b>{time}</b><span><PandaIcon name={likelyActivity(time)} />{t.doing(activityLabel[locale][likelyActivity(time)])}</span></dd>
        </div>
      ) : null}
    </dl>
  );
}
