"use client";

import type { PublicLocale } from "@/lib/locales";

import { findCopy } from "./find-copy";
import { FIND_MAX_LENGTH, FindPandaWorkspace } from "./find-panda";
import styles from "./find.module.css";

const stay = () => {};

/** The address always holds what is asked for, to share it or to come back to it. */
function keepInAddress(query: string) {
  window.history.replaceState(null, "", query ? `?q=${encodeURIComponent(query)}` : window.location.pathname);
}

export function FindPage({ locale, query }: { locale: PublicLocale; query: string }) {
  return (
    <main id="main-content" className={styles.page} data-testid="search-page">
      <h1 className="sr-only">{findCopy[locale].title}</h1>
      {/* Another address asks for something else. */}
      <FindPandaWorkspace key={query} locale={locale} query={query.slice(0, FIND_MAX_LENGTH)} onAsk={keepInAddress} onLeave={stay} />
    </main>
  );
}
