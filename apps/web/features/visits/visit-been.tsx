"use client";

import section from "@/components/ui/page-section.module.css";
import type { PublicLocale } from "@/lib/locales";

import { useCheckin } from "./use-checkin";
import { visitCopy } from "./visit-copy";
import styles from "./visit-page.module.css";

/** Writes down that the visitor was there today. It never says that they saw a panda. */
export function VisitBeen({ placeId, path, name, locale }: { placeId: string; path: string; name: string; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const { enabled, today, checked, busy, failed, toggle } = useCheckin(placeId, path);
  if (!enabled) return null;
  return (
    <section className={`${section.section} ${section.pink} ${styles.been}`} aria-labelledby="visit-been">
      <div aria-live="polite">
        <h2 id="visit-been">{checked ? t.beenDone(name) : t.been}</h2>
        <p>{failed ? t.beenFailed : checked ? t.beenDoneText(today) : t.beenText}</p>
      </div>
      <button type="button" disabled={busy} aria-pressed={checked} onClick={toggle}>{checked ? t.beenUndo : t.beenButton}</button>
    </section>
  );
}
