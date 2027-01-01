"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import type { PublicLocale } from "@/lib/locales";

import { findCopy } from "./find-copy";
import { FIND_MAX_LENGTH, FindPandaWorkspace } from "./find-panda";
import styles from "./find.module.css";

const stay = () => {};

/** The address always holds what is asked for, to share it or to come back to it. */
export function FindPage({ locale }: { locale: PublicLocale }) {
  const address = useSearchParams().get("q")?.trim() ?? "";
  const [asked, setAsked] = useState(address);
  const [seen, setSeen] = useState(address);
  const [start, setStart] = useState({ query: address, times: 0 });
  if (address !== seen) {
    setSeen(address);
    // Not from the field: somebody went back, or followed a link.
    if (address !== asked) {
      setAsked(address);
      setStart({ query: address, times: start.times + 1 });
    }
  }
  const ask = (query: string) => {
    setAsked(query);
    window.history.replaceState(null, "", query ? `?q=${encodeURIComponent(query)}` : window.location.pathname);
  };
  return (
    <main id="main-content" className={styles.page} data-testid="search-page">
      <h1 className="sr-only">{findCopy[locale].title}</h1>
      <FindPandaWorkspace key={start.times} locale={locale} query={start.query.slice(0, FIND_MAX_LENGTH)} onAsk={ask} onLeave={stay} />
    </main>
  );
}
