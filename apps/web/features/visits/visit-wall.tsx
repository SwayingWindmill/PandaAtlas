"use client";

import { visitorDay, yearsOld } from "@zhipanda/my-panda";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import section from "@/components/ui/page-section.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import type { PublicLocale } from "@/lib/locales";
import { useNow } from "@/lib/my-panda/my-panda-store";

import type { VisitPanda } from "./load-visit";
import { visitCopy } from "./visit-copy";
import styles from "./visit-page.module.css";

const LARGE = 2;

/** Everybody who lives there. The one chosen is told about beside the heading. */
export function VisitWall({ pandas, locale }: { pandas: readonly VisitPanda[]; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const now = useNow();
  const [chosen, setChosen] = useState(pandas[0]!.slug);
  const panda = pandas.find(({ slug }) => slug === chosen) ?? pandas[0]!;
  const ageOf = ({ sure, birthDate }: VisitPanda) => {
    if (!sure) return t.unsure;
    if (!birthDate) return t.noAge;
    return now ? t.age(yearsOld(birthDate, visitorDay(now))) : "\u00a0";
  };

  return (
    <>
      <div className={styles.wallTop}>
        <div>
          <h2 id="visit-who">{t.who(pandas.length)}</h2>
          <p className={section.lede}>{t.whoLede}</p>
        </div>
        <div className={styles.tell} aria-live="polite">
          <PandaFace src={panda.photo} focus={panda.focus} className={styles.tellFace} />
          <div><b>{panda.name}</b>{panda.about ? <p>{panda.about}</p> : null}</div>
          <Link href={`/${locale}/pandas/${panda.slug}` as Route}>{t.open}</Link>
        </div>
      </div>
      <ul className={styles.wall}>
        {pandas.map((item, index) => (
          <li key={item.slug} data-large={index < LARGE && pandas.length > LARGE * 2 ? "" : undefined}>
            <button type="button" aria-pressed={item === panda} data-empty={item.photo ? undefined : ""} onClick={() => setChosen(item.slug)}>
              <PandaFace src={item.photo} focus={item.focus} lazy className={styles.face} />
              {item.name}
              <small>{ageOf(item)}</small>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
