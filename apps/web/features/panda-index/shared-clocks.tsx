"use client";

import type { Route } from "next";
import Link from "next/link";

import { FaceGrid, FaceItem } from "@/components/ui/face-grid";
import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { activityLabel } from "@/features/my-panda/panda-today";
import type { IndexFace } from "@/features/panda-index/load-index-faces";
import { cityOfZone } from "@/features/panda-index/zone-cities";
import { daysUntilBirthday, isDark, likelyActivity, localDay, localTime } from "@/lib/my-panda/panda-day";
import { useNow } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";

import styles from "./panda-index.module.css";

export interface ClockHome {
  slug: string;
  name: string;
  count: number;
  position: { latitude: number; longitude: number } | null;
  /** The whole list of this home, when it is longer than what is shown here. */
  allHref: string | null;
  pandas: Array<Pick<IndexFace, "photo" | "focus"> & { id: string; slug: string; name: string; lang?: string; birthDate: string | null }>;
}

export interface Clock {
  offset: number;
  timeZone: string;
  homes: ClockHome[];
}

const copy = {
  zh: {
    clocks: "各地现在几点",
    time: (city: string) => `${city}时间`,
    count: (count: number) => `${count} 只`,
    all: (count: number) => `看全部 ${count} 只`,
    allOf: (name: string, count: number) => `看${name}的全部 ${count} 只`,
    doing: (activity: string) => `大概在${activity}`,
    dark: "天黑了",
    light: "天亮着",
    partlyDark: "有的地方天黑了",
    birthday: "今天生日",
    basis: "住处是最后一次核实的记录，不是实时位置。有几只是否在世还待确认，资料页里有标明。在做什么是按野外大熊猫的作息推算的，作息来自 WWF 中国。",
  },
  en: {
    clocks: "What time it is there",
    time: (city: string) => `${city} time`,
    count: (count: number) => `${count} ${count === 1 ? "panda" : "pandas"}`,
    all: (count: number) => `See all ${count}`,
    allOf: (name: string, count: number) => `See all ${count} at ${name}`,
    doing: (activity: string) => `Probably ${activity}`,
    dark: "Dark there now",
    light: "Light there now",
    partlyDark: "Dark in some places",
    birthday: "Birthday today",
    basis: "Homes are the last verified record, not a live location. Whether a few of these pandas are alive is still to be confirmed; their profiles say so. What they are doing is estimated from the daily rhythm of wild pandas, as described by WWF China.",
  },
} as const;

/** Where pandas live, by the time it is there now. Each home is black after its own sunset; a clock is black once all its homes are. */
export function SharedClocks({ locale, clocks }: { locale: PublicLocale; clocks: Clock[] }) {
  const t = copy[locale];
  const now = useNow();
  const shown = clocks.map((clock) => ({
    ...clock,
    homes: clock.homes.map((home) => ({ ...home, dark: now && home.position ? isDark(now, home.position) : null })),
    anchor: `clock${clock.offset}`,
    city: cityOfZone(clock.timeZone, locale),
    time: now && localTime(now, clock.timeZone),
    today: now && localDay(now, clock.timeZone),
  })).map((clock) => ({
    ...clock,
    dark: clock.homes.every((home) => home.dark),
    partlyDark: clock.homes.some((home) => home.dark),
  }));

  return (
    <>
      <nav aria-label={t.clocks} className={styles.band}>
        {[...shown].sort((left, right) => left.offset - right.offset).map((clock) => (
          <a key={clock.anchor} href={`#${clock.anchor}`} data-dark={clock.dark ? "" : undefined}>
            <span>{clock.city}</span>
            <b>{clock.time ?? "–"}</b>
            {now ? <span className="sr-only">{clock.dark ? t.dark : clock.partlyDark ? t.partlyDark : t.light}</span> : null}
          </a>
        ))}
      </nav>
      <p className={styles.basis}>{t.basis}</p>
      {shown.map((clock) => {
        const activity = clock.time ? likelyActivity(clock.time) : null;
        return (
          <section key={clock.anchor} id={clock.anchor} className={styles.clock} aria-labelledby={`${clock.anchor}-title`}>
            <header data-dark={clock.dark ? "" : undefined}>
              <h2 id={`${clock.anchor}-title`}>{t.time(clock.city)}{clock.time ? <> <span>{clock.time}</span></> : null}</h2>
              <p>{activity ? <><PandaIcon name={activity} />{t.doing(activityLabel[locale][activity])}</> : null}</p>
            </header>
            {clock.homes.map((home) => (
              <section key={home.slug} className={styles.home} data-dark={home.dark ? "" : undefined} aria-labelledby={`home-${home.slug}`}>
                <div>
                  <h3 id={`home-${home.slug}`}><Link href={`/${locale}/places/${home.slug}` as Route}>{home.name}</Link></h3>
                  <p>{t.count(home.count)}</p>
                  <p>{home.dark === null ? null : home.dark ? t.dark : t.light}</p>
                </div>
                <div>
                  <FaceGrid label={home.name}>
                    {home.pandas.map((panda) => {
                      const birthday = clock.today !== null && panda.birthDate !== null && daysUntilBirthday(panda.birthDate, clock.today) === 0;
                      return (
                        <FaceItem
                          key={panda.id}
                          href={`/${locale}/pandas/${panda.slug}`}
                          name={panda.name}
                          lang={panda.lang}
                          photo={panda.photo}
                          focus={panda.focus}
                          note={birthday ? t.birthday : null}
                          ringed={birthday}
                        />
                      );
                    })}
                  </FaceGrid>
                  {home.allHref ? (
                    <Link href={home.allHref as Route} className={page.quiet} aria-label={t.allOf(home.name, home.count)}>{t.all(home.count)}</Link>
                  ) : null}
                </div>
              </section>
            ))}
          </section>
        );
      })}
    </>
  );
}
