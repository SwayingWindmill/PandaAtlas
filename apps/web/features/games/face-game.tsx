"use client";

import type { FaceMemory } from "@zhipanda/my-panda";
import type { FacePanda } from "@zhipanda/my-panda/questions";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import page from "@/components/ui/full-page.module.css";
import type { PublicLocale } from "@/lib/locales";

import { FaceAngles } from "./face-angles";
import { faceCopy } from "./face-copy";
import { keepAnswer, readFaceMemory } from "./face-memory";
import { FaceRound } from "./face-round";
import { FaceWall } from "./face-wall";
import styles from "./face-game.module.css";

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** What is on the page is the part of the address after the #, so that the browser can go back from a round to the wall. */
const useHash = () => useSyncExternalStore(subscribeToHash, () => window.location.hash.slice(1), () => null);

function Views({ view, pandas, locale }: { view: string; pandas: readonly FacePanda[]; locale: PublicLocale }) {
  const t = faceCopy[locale];
  const [memory, setMemory] = useState<FaceMemory>(readFaceMemory);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(view);
  useEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [view]);

  const opened = pandas.find((panda) => panda.slug === view);
  if (view === "play" && pandas.length) return <FaceRound pandas={pandas} memory={memory} locale={locale} t={t} headingRef={heading} onAnswer={(answer) => setMemory(keepAnswer(answer))} />;
  if (opened) return <FaceAngles key={opened.id} panda={opened} seen={new Set(memory.seen)} locale={locale} t={t} headingRef={heading} />;
  return <FaceWall pandas={pandas} known={[...memory.known].reverse().flatMap((id) => pandas.find((panda) => panda.id === id) ?? [])} t={t} headingRef={heading} />;
}

/** Whose faces a visitor knows, and rounds of questions about the others. */
export function FaceGame({ pandas, locale }: { pandas: readonly FacePanda[]; locale: PublicLocale }) {
  const view = useHash();
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <div className={`${page.page} ${styles.game}`}>
      {/* The page is the same for everybody; who is known already is only known in the browser. */}
      {view === null ? <FaceWall pandas={pandas} known={null} t={faceCopy[locale]} headingRef={heading} /> : <Views view={view} pandas={pandas} locale={locale} />}
    </div>
  );
}
