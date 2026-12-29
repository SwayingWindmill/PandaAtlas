"use client";

/* eslint-disable @next/next/no-img-element -- fixed photos of this page, already at the size they are shown. */

import { PAIRS } from "@zhipanda/my-panda/live";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import section from "@/components/ui/page-section.module.css";
import type { PublicLocale } from "@/lib/locales";

import { liveCopy } from "./live-copy";
import styles from "./live-page.module.css";

/** Two pandas share a camera: who is who. */
export function TellApart({ locale }: { locale: PublicLocale }) {
  const t = liveCopy[locale];
  const [chosen, setChosen] = useState(0);
  const pair = PAIRS[chosen]!;
  return (
    <section className={section.section} aria-labelledby="live-pair">
      <h2 id="live-pair" aria-live="polite">{pair.heading[locale]}</h2>
      <div className={`${section.chips} ${styles.pairs}`}>
        {PAIRS.map((item, index) => <button key={item.place.en} type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>{item.place[locale]}</button>)}
      </div>
      <div className={styles.two}>
        {pair.pandas.map((panda) => (
          <div key={panda.slug}>
            <img src={`/live/${panda.slug}.webp`} alt={panda.name[locale]} loading="lazy" decoding="async" />
            <h3>{panda.name[locale]}</h3>
            <p>{panda.told[locale]}</p>
            <Link href={`/${locale}/pandas/${panda.slug}` as Route}>{t.profile(panda.name[locale])}</Link>
          </div>
        ))}
      </div>
      <p className={styles.credit}>{t.credit(pair.credit[locale])}</p>
    </section>
  );
}
