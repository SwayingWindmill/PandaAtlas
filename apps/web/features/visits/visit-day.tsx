"use client";

import { localDay, localTime } from "@zhipanda/my-panda";
import { clockTime, isClosedOn, minutesOf, seasonOn, type VisitHours } from "@zhipanda/my-panda/opening-hours";
import { useState } from "react";

import section from "@/components/ui/page-section.module.css";
import type { PublicLocale } from "@/lib/locales";
import { useNow } from "@/lib/my-panda/my-panda-store";

import { visitCopy } from "./visit-copy";
import styles from "./visit-page.module.css";

/** The hours of a day as a bar: when one can get in, and where in it we are now. */
export function VisitDay({ hours, timeZone, locale }: { hours: VisitHours; timeZone: string; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const now = useNow();
  const [chosen, setChosen] = useState<string | null>(null);
  const today = now ? localDay(now, timeZone) : null;
  const current = today === null ? null : seasonOn(hours, today);
  const season = hours.seasons.find(({ from }) => from === chosen) ?? current ?? hours.seasons[0]!;
  const { open, afternoonFrom, lastEntry, close } = season;
  const last = lastEntry ?? close;
  const [start, end] = [minutesOf(open), minutesOf(close)];
  const at = (time: string) => `${((minutesOf(time) - start) / (end - start)) * 100}%`;
  const time = now ? localTime(now, timeZone) : null;
  const nowInside = today !== null && season === current && !isClosedOn(hours, today) && time !== null && time > open && time < close;
  const parts = afternoonFrom
    ? [{ key: "morning", name: t.morning, from: open, to: afternoonFrom }, { key: "afternoon", name: t.afternoon, from: afternoonFrom, to: last }]
    : [{ key: "morning", name: t.enter, from: open, to: last }];
  const ticks = [
    { time: open, label: t.opens },
    ...(afternoonFrom ? [{ time: afternoonFrom, label: t.change }] : []),
    ...(lastEntry ? [{ time: lastEntry, label: t.last }] : []),
    { time: close, label: t.closes },
  ];

  return (
    <div className={styles.day}>
      {hours.seasons.length > 1 ? (
        <div className={section.chips}>
          {hours.seasons.map((item) => (
            <button key={item.from} type="button" aria-pressed={item === season} onClick={() => setChosen(item.from)}>{t.season(item.from, item.to)}</button>
          ))}
        </div>
      ) : null}
      <div className={styles.bar}>
        {parts.map((part) => (
          <div key={part.key} data-part={part.key} style={{ flexGrow: minutesOf(part.to) - minutesOf(part.from) }}>
            <b>{part.name}</b>
            <span>{t.span(clockTime(part.from), clockTime(part.to))}</span>
          </div>
        ))}
        {last === close ? null : <div data-part="out" style={{ flexGrow: end - minutesOf(last) }} />}
        {nowInside ? <i className={styles.nowLine} style={{ left: at(time) }}><span className="sr-only">{`${t.now} ${clockTime(time)}`}</span></i> : null}
      </div>
      <ol className={styles.ticks}>
        {ticks.map((tick) => <li key={tick.label} style={{ left: at(tick.time) }}><b>{clockTime(tick.time)}</b>{tick.label}</li>)}
      </ol>
    </div>
  );
}
