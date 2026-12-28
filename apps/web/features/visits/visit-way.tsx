"use client";

import { useState } from "react";

import section from "@/components/ui/page-section.module.css";
import { PandaIcon, type PandaIconName } from "@/components/ui/panda-icon";
import type { InstitutionFacilityItem } from "@/features/institutions/institution-page-view-model";
import type { PublicLocale } from "@/lib/locales";

import { visitCopy } from "./visit-copy";
import styles from "./visit-page.module.css";

const ICONS: Readonly<Record<string, PandaIconName>> = { metro: "train", bus: "bus", walk: "pin" };

export function VisitRoutes({ routes, locale }: { routes: InstitutionFacilityItem["routes"]; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const [chosen, setChosen] = useState(0);
  return (
    <>
      {routes.length > 1 ? (
        <div className={section.chips}>
          {routes.map((route, index) => <button key={route.to} type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>{t.routeTo(route.to)}</button>)}
        </div>
      ) : null}
      <ol className={styles.route}>
        {routes[chosen]!.stops.map((stop) => (
          <li key={stop.name}>
            <b>{stop.name}</b>
            {stop.onward ? <small>{stop.by ? <PandaIcon name={ICONS[stop.by]!} /> : null}{stop.onward}</small> : null}
          </li>
        ))}
      </ol>
    </>
  );
}

export function VisitTaxi({ taxis, locale }: { taxis: InstitutionFacilityItem["taxis"]; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const [chosen, setChosen] = useState(0);
  const taxi = taxis[chosen]!;
  return (
    <div className={styles.taxi}>
      <div>
        <h3>{t.taxi}</h3>
        <div className={section.chips}>
          {taxis.map((item, index) => <button key={item.from} type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>{item.from}</button>)}
        </div>
      </div>
      <output>{t.fare(taxi.yuan)}<small>{t.minutes(taxi.minutes)}</small></output>
    </div>
  );
}
