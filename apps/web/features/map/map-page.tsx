import type { Route } from "next";
import Link from "next/link";
import { Fragment } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PublicLocale } from "@/lib/locales";
import { cn } from "@/lib/utils";

import { mapCopy } from "./map-copy";
import styles from "./map-page.module.css";
import { MapStage } from "./map-stage";
import { NearestHomes } from "./nearest-homes";
import type { PandaMapData } from "./panda-map";

export function MapPage({ locale, data }: { locale: PublicLocale; data: PandaMapData }) {
  const t = mapCopy[locale];
  return (
    <div className={cn(page.page, styles.map)} data-locale={locale}>
      <MapStage locale={locale} data={data} />
      <NearestHomes locale={locale} homes={data.homes} />
      {data.moves.length ? (
        <section className={cn(styles.section, styles.moves)} aria-labelledby="moves-title">
          <h2 id="moves-title">{t.movedCount(new Set(data.moves.flatMap((move) => move.pandas.map((panda) => panda.slug))).size, data.thisYear)}</h2>
          <p className={styles.lede}>{t.movedText}</p>
          <ol>
            {data.moves.map((move) => (
              <li key={`${move.on}-${move.pandas[0]!.slug}`}>
                <time dateTime={move.on}>{t.day(move.on)}</time>
                <div>
                  <p>
                    {move.from ? <span>{move.from.name}</span> : null}
                    <PandaIcon name="go" /><span className="sr-only">{t.to}</span>
                    <span>{move.to.name}</span>
                  </p>
                  <small>
                    {move.pandas.map((panda, index) => (
                      <Fragment key={panda.slug}>
                        {index ? locale === "zh" ? "、" : ", " : null}
                        <Link href={`/${locale}/pandas/${panda.slug}` as Route}>{panda.name}</Link>
                      </Fragment>
                    ))}
                  </small>
                </div>
                <span className={styles.travellers}>
                  {move.pandas.slice(0, 3).map((panda) => <PandaFace key={panda.slug} src={panda.photo} focus={panda.focus} lazy className={styles.face} />)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <p className={styles.foot}>{t.foot}</p>
    </div>
  );
}
