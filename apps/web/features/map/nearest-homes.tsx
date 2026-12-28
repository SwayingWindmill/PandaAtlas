"use client";

/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import type { Route } from "next";
import Link from "next/link";
import { useRef, useState } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PublicLocale } from "@/lib/locales";
import { kilometresBetween, type EarthPoint } from "@zhipanda/world-map";

import { mapCopy } from "./map-copy";
import styles from "./map-page.module.css";
import type { MapHome } from "./panda-map";

const CITIES: Record<PublicLocale, ReadonlyArray<EarthPoint & { name: string }>> = {
  zh: [
    { name: "上海", latitude: 31.23, longitude: 121.47 },
    { name: "北京", latitude: 39.9, longitude: 116.4 },
    { name: "广州", latitude: 23.13, longitude: 113.26 },
    { name: "成都", latitude: 30.67, longitude: 104.07 },
    { name: "武汉", latitude: 30.6, longitude: 114.3 },
    { name: "西安", latitude: 34.34, longitude: 108.94 },
    { name: "杭州", latitude: 30.27, longitude: 120.15 },
  ],
  en: [
    { name: "London", latitude: 51.51, longitude: -0.13 },
    { name: "New York", latitude: 40.71, longitude: -74.01 },
    { name: "Los Angeles", latitude: 34.05, longitude: -118.24 },
    { name: "Berlin", latitude: 52.52, longitude: 13.4 },
    { name: "Singapore", latitude: 1.35, longitude: 103.82 },
    { name: "Tokyo", latitude: 35.68, longitude: 139.69 },
    { name: "Sydney", latitude: -33.87, longitude: 151.21 },
  ],
};
const SHOWN = 3;

export function NearestHomes({ locale, homes }: { locale: PublicLocale; homes: readonly MapHome[] }) {
  const t = mapCopy[locale];
  const cities = CITIES[locale];
  const [from, setFrom] = useState<EarthPoint & { name: string | null }>(cities[0]!);
  const [failed, setFailed] = useState(false);
  const asked = useRef(0);
  const nearest = homes
    .map((home) => ({ home, away: kilometresBetween(from, home.position) }))
    .sort((left, right) => left.away - right.away)
    .slice(0, SHOWN);

  /** A later choice of city stands when the position comes in after it. */
  function choose(place: EarthPoint & { name: string | null }) {
    asked.current += 1;
    setFailed(false);
    setFrom(place);
  }
  function locate() {
    asked.current += 1;
    const request = asked.current;
    setFailed(false);
    // The position stays in this browser.
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (asked.current === request) choose({ name: null, latitude: coords.latitude, longitude: coords.longitude });
      },
      () => {
        if (asked.current === request) setFailed(true);
      },
      { maximumAge: 600_000, timeout: 10_000 },
    );
  }

  if (!nearest.length) return null;
  return (
    <section className={styles.section} aria-labelledby="nearest-title">
      <h2 id="nearest-title" aria-live="polite">{t.nearest(from.name, nearest[0]!.home.name)}</h2>
      <p className={styles.lede}>{t.nearestText}</p>
      <div className={styles.cities}>
        <button type="button" className={page.primary} aria-pressed={from.name === null} onClick={locate}><PandaIcon name="pin" />{t.locate}</button>
        {cities.map((city) => (
          <button key={city.name} type="button" aria-pressed={city.name === from.name} onClick={() => choose(city)}>{city.name}</button>
        ))}
      </div>
      {failed ? <p className={styles.lede} role="status">{t.noLocation}</p> : null}
      <ol className={styles.nearest}>
        {nearest.map(({ home, away }) => (
          <li key={home.slug}>
            <Link href={`/${locale}/places/${home.slug}` as Route}>
              {home.lead ? (
                <img src={home.lead.photo} alt="" loading="lazy" decoding="async" style={{ objectPosition: home.lead.focus ? `${home.lead.focus.x}% ${home.lead.focus.y}%` : undefined }} />
              ) : (
                <span className={styles.faces}>{home.residents.slice(0, SHOWN).map((panda) => <PandaFace key={panda.slug} src={panda.photo} focus={panda.focus} lazy className={styles.face} />)}</span>
              )}
              <span>
                <small>{t.kilometres(Math.round(away))}</small>
                <b>{home.name}</b>
                <small>{t.live(home.residents.slice(0, SHOWN).map((panda) => panda.name), home.count)}</small>
                {home.lead?.credit ? <small className={styles.credit}>{t.credit(home.lead.credit)}</small> : null}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <details className={styles.all}>
        <summary>{t.all(homes.length)}</summary>
        <ul>
          {[...homes].sort((left, right) => Number(right.near) - Number(left.near)).map((home) => (
            <li key={home.slug}><Link href={`/${locale}/places/${home.slug}` as Route}>{home.name}</Link></li>
          ))}
        </ul>
      </details>
    </section>
  );
}
