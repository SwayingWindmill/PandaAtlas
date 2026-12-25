"use client";

import type { Route } from "next";
import Link from "next/link";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { activityLabel } from "@/features/my-panda/panda-today";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PandaCard } from "@/features/my-panda/panda-card";
import { likelyActivity, localTime } from "@/lib/my-panda/panda-day";
import { useNow } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";

import styles from "./home-page.module.css";

const copy = {
  zh: { label: "它们现在在干什么", map: "看看熊猫都住在哪儿", basis: "按野外大熊猫的作息推算，作息来自 WWF 中国" },
  en: { label: "What they are doing now", map: "See where pandas live", basis: "Estimated from the daily rhythm of wild pandas, as described by WWF China" },
} as const;

/** One panda per time zone, those awake first, so the sentence spans the globe and something is going on in it. */
function onePerZone(pandas: PandaCard[], now: Date | null): PandaCard[] {
  const zones = new Map<string, PandaCard>();
  for (const panda of pandas) {
    if (panda.timeZone && panda.city && !zones.has(panda.timeZone)) zones.set(panda.timeZone, panda);
  }
  const asleep = (panda: PandaCard) => Number(now !== null && likelyActivity(localTime(now, panda.timeZone!)) === "resting");
  return [...zones.values()].sort((left, right) => asleep(left) - asleep(right)).slice(0, 3);
}

export function NowLine({ locale, pandas }: { locale: PublicLocale; pandas: PandaCard[] }) {
  const t = copy[locale];
  const now = useNow();
  const zh = locale === "zh";
  const shown = onePerZone(pandas, now);
  if (!shown.length) return null;

  return (
    <section className={styles.now} aria-label={t.label}>
      <p className={styles.nowText}>
        {shown.map((panda) => {
          const time = now ? localTime(now, panda.timeZone!) : null;
          const activity = time ? likelyActivity(time) : null;
          const face = panda.photo ? <PandaFace src={panda.photo.src} focus={panda.focus} className={styles.nowFace} /> : null;
          return (
            <span key={panda.slug} data-asleep={activity === "resting" ? "" : undefined}>
              {zh ? (
                <>
                  <span className={styles.nowWords}>{panda.city}{time ? `现在 ${time}，` : "的"}</span>
                  <span className={styles.nowPanda}>{face}{panda.name}</span>
                  {activity ? <span className={`${styles.nowDoing} ${styles.nowWords}`}>大概在{activityLabel.zh[activity]}。</span> : "。"}
                </>
              ) : (
                <>
                  {time ? `It is ${time} in ${panda.city}. ` : `In ${panda.city}: `}
                  <span className={styles.nowPanda}>{face}{panda.name}</span>
                  {activity ? <span className={styles.nowDoing}> is probably {activityLabel.en[activity]}. </span> : ". "}
                </>
              )}
            </span>
          );
        })}
      </p>
      <div className={styles.nowFoot}>
        <Link href={`/${locale}/map` as Route} className={page.solid}><PandaIcon name="pin" />{t.map}</Link>
        <small>{t.basis}</small>
      </div>
    </section>
  );
}
