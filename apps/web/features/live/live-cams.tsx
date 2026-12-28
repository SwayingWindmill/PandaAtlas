"use client";

import { localTime } from "@zhipanda/my-panda";
import { useState } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { heroStyles, PandaHero, type HeroPicture } from "@/components/ui/panda-hero";
import { PandaIcon } from "@/components/ui/panda-icon";
import section from "@/components/ui/page-section.module.css";
import type { NamedFace } from "@/features/panda-index/named-faces";
import { HEROES, heroCredit } from "@/features/portraits/heroes";
import type { PublicLocale } from "@/lib/locales";
import { useNow } from "@/lib/my-panda/my-panda-store";

import { clock, DAY_MINUTES, FEEDS, isOn, minuteIn, spansOf, type Feed, type Span } from "./feeds";
import { liveCopy } from "./live-copy";
import styles from "./live-page.module.css";

const HOURS = [0, 4, 8, 12, 16, 20, 24];
const EVENING = 18 * 60;
/** Late in the day the label of the line would run out of the chart. */
const LATE = 21 * 60;
/** The one photo without a cut-out. */
const ATLANTA: HeroPicture = { kind: "photo", src: "/live/fu-shuang-atlanta.webp", focus: { x: 50, y: 20, zoom: 1 }, ground: "#26301f" };
const ATLANTA_CREDIT = { zh: "成都大熊猫繁育研究基金会", en: "Chengdu Research Foundation of Giant Panda Breeding" };

interface Showing {
  feed: Feed;
  spans: Span[];
  on: boolean;
}

/** Chinese readers read the cameras in Beijing time, everybody else in their own. */
const zoneFor = (locale: PublicLocale) => (locale === "zh" ? "Asia/Shanghai" : Intl.DateTimeFormat().resolvedOptions().timeZone);

function useShowings(locale: PublicLocale): { showings: Showing[]; minute: number; now: Date } | null {
  const now = useNow();
  if (!now) return null;
  const zone = zoneFor(locale);
  const minute = minuteIn(now, zone);
  return {
    now,
    minute,
    showings: FEEDS.map((feed) => {
      const spans = spansOf(feed, now, zone);
      return { feed, spans, on: isOn(spans, minute) };
    }),
  };
}

/** The cameras to choose from, the first screen of the page. */
export function LiveHero({ faces, locale }: { faces: Readonly<Record<string, NamedFace>>; locale: PublicLocale }) {
  const t = liveCopy[locale];
  const live = useShowings(locale);
  const [chosen, setChosen] = useState<string | null>(null);
  // An American camera that is on right now is the rarer sight.
  const feed = FEEDS.find(({ key }) => key === chosen) ?? live?.showings.find(({ on, feed: { airing } }) => on && airing !== "always")?.feed ?? FEEDS[0]!;
  const panda = faces[feed.face];
  const cutout = feed.face in HEROES;
  const picture: HeroPicture = cutout ? { kind: "cutout", slug: feed.face, ground: HEROES[feed.face]!.ground } : ATLANTA;

  return (
    <PandaHero
      tall
      heading={t.title}
      word={feed.word[locale]}
      picture={picture}
      credit={<>{panda ? t.inPhoto(panda.name, feed.sure) : null}{t.credit(cutout ? heroCredit(feed.face, locale) : ATLANTA_CREDIT[locale])}</>}
    >
      <p className={heroStyles.lead}>{live ? t.count(clock(live.minute), live.showings.filter(({ on }) => on).length) : t.all(FEEDS.length)}</p>
      <div role="group" aria-label={t.list} className={styles.feeds}>
        {FEEDS.map((item) => {
          const showing = live?.showings.find((other) => other.feed === item);
          const next = showing?.spans[0]?.[0] ?? 0;
          const when = live && next > live.minute ? (next >= EVENING ? "tonight" : "today") : "tomorrow";
          return (
            <button key={item.key} type="button" aria-pressed={item === feed} onClick={() => setChosen(item.key)}>
              <PandaFace src={faces[item.face]?.photo ?? null} focus={faces[item.face]?.focus ?? null} className={styles.feedFace} />
              <span>
                <b>{item.name[locale]}</b>
                <small>
                  {item.airing === "always" ? t.always : live ? t.there(localTime(live.now, item.timeZone)) : "\u00a0"}
                  {showing && !showing.on && item.replay ? `${locale === "zh" ? "，" : ", "}${t.replay}` : null}
                </small>
              </span>
              <span className={styles.state} data-on={showing?.on ? "" : undefined}>
                {showing ? (showing.on ? t.on : t.starts(when, clock(next), item.airing === "daylight")) : null}
              </span>
            </button>
          );
        })}
      </div>
      <div className={heroStyles.acts}>
        <a href={feed.url} rel="noopener" className={page.primary}>{t.watch(feed.site[locale])}<PandaIcon name="go" /></a>
      </div>
    </PandaHero>
  );
}

/** One day from left to right, and when each camera is on. */
export function LiveClock({ locale }: { locale: PublicLocale }) {
  const t = liveCopy[locale];
  const live = useShowings(locale);
  const at = (minute: number) => `${(minute / DAY_MINUTES) * 100}%`;
  const told = ({ feed, spans }: Showing) => {
    if (feed.airing === "always") return t.allDay;
    const over = spans.length > 1;
    return t.span([spans[0]![0], over ? spans[1]![1] : spans[0]![1]], over, clock, feed.airing === "daylight");
  };
  return (
    <section className={`${section.section} ${section.ink}`} aria-labelledby="live-clock">
      <h2 id="live-clock">{t.chart.map((line) => <span key={line} className="block">{line}</span>)}</h2>
      <p className={section.lede}>{t.chartText}</p>
      <div className={styles.chart}>
        {live ? (
          <div>
            <ul>
              {live.showings.map((showing) => {
                const widest = Math.max(...showing.spans.map(([from, to]) => to - from));
                const words = told(showing);
                return (
                  <li key={showing.feed.key}>
                    <b>{showing.feed.word[locale]} <i>{words}</i></b>
                    {showing.spans.map(([from, to]) => (
                      <span
                        key={from}
                        aria-hidden="true"
                        data-starts={from > 0 || to === DAY_MINUTES ? "" : undefined}
                        data-ends={to < DAY_MINUTES || from === 0 ? "" : undefined}
                        style={{ left: at(from), width: at(to - from) }}
                      >
                        {to - from === widest ? words : null}
                      </span>
                    ))}
                  </li>
                );
              })}
            </ul>
            <p className={styles.now} data-late={live.minute > LATE ? "" : undefined} style={{ left: at(live.minute) }}><b>{t.now(clock(live.minute))}</b></p>
            <p className={styles.hours} aria-hidden="true">{HOURS.map((hour) => <span key={hour} style={{ left: at(hour * 60) }}>{hour}:00</span>)}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
