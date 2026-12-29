"use client";

import { type FaceMemory, facesDue, visitorDay } from "@zhipanda/my-panda";
import { eyesIn, type FacePanda, type FaceQuestion, faceRound, photoId } from "@zhipanda/my-panda/questions";
import type { Route } from "next";
import Link from "next/link";
import { type RefObject, useEffect, useRef, useState } from "react";

import page from "@/components/ui/full-page.module.css";
import type { PublicLocale } from "@/lib/locales";

import type { FaceCopy } from "./face-copy";
import { frontUrl, Laid, photoUrl, useSize } from "./face-photo";
import { type Found, Question } from "./face-question";
import styles from "./face-round.module.css";

/** The first photos come in together. If that takes longer, each comes when it can. */
const PATIENCE = 3000;

export interface Playing {
  round: number;
  questions: readonly FaceQuestion[];
  step: number;
  found: readonly Found[];
}

function deal(pandas: readonly FacePanda[], memory: FaceMemory, round: number, before: readonly FaceQuestion[] = []): Playing {
  const questions = faceRound({
    pandas,
    round,
    known: new Set(memory.known),
    due: facesDue(memory, visitorDay(new Date())),
    seen: new Set(memory.seen),
    recent: new Set(before.map(({ answer }) => answer.panda.id)),
    // public/heroes has every large photo there is.
    large: () => true,
  });
  return { round, questions, step: 0, found: [] };
}

async function fetchPhotos({ kind, answer, beside, options }: FaceQuestion): Promise<void> {
  const shown = [answer, ...(beside ? [beside] : []), ...(kind === "match" || kind === "name" || kind === "eye" ? [] : options)];
  const urls = new Set(shown.map(({ panda, photo }) => photoUrl(panda.slug, photo)));
  if (answer.photo.file === null) urls.add(frontUrl(answer.panda.slug));
  await Promise.allSettled(Array.from(urls, (url) => {
    const image = new Image();
    image.src = url;
    return image.decode();
  }));
}

/** The pandas of a round, one pair of eyes after the other. Whoever took more than one try is in the dark. */
function Finished({ found, locale, t, headingRef, onAgain }: { found: readonly Found[]; locale: PublicLocale; t: FaceCopy; headingRef: RefObject<HTMLHeadingElement | null>; onAgain: () => void }) {
  const [list, size] = useSize();
  const missed = found.filter((one) => one.missed).length;
  const none = found.length === 0;
  const band = size && !none ? { width: size.width, height: size.height / found.length } : null;
  return (
    <div className={styles.finished}>
      <header>
        <h1 ref={headingRef} id="faces-title" tabIndex={-1}>{none ? t.noneAsked : missed === 0 ? t.allRight : missed === found.length ? t.noneRight : t.someRight(found.length - missed)}</h1>
        <p>{none ? t.online : missed === 0 ? t.others : t.back}</p>
      </header>
      <ul ref={list as RefObject<HTMLUListElement>} aria-label={t.five}>
        {band ? found.map(({ question: { answer: { panda, photo } }, missed: dark }) => (
          <li key={panda.id} data-missed={dark ? "" : undefined}>
            <Laid slug={panda.slug} photo={photo} rect={eyesIn(photo, band.width, band.height, 0.57)} />
            <Link href={`/${locale}/pandas/${panda.slug}` as Route}>{panda.name}<span className="sr-only">{`${locale === "zh" ? "，" : ", "}${dark ? t.wasMissed : t.wasRight}`}</span></Link>
          </li>
        )) : null}
      </ul>
      <div className={styles.actions}>
        <button type="button" className={page.primary} onClick={onAgain}>{t.again}</button>
        <a href="#wall">{t.toWall}</a>
      </div>
    </div>
  );
}

/** Rounds of five questions about the pandas' faces, from easy to hard, with nothing else on the screen. */
export function FaceRound({ pandas, memory, kept, locale, t, headingRef, onAnswer, onKeep, onTaken }: {
  pandas: readonly FacePanda[];
  memory: FaceMemory;
  /** A round that was left for a look at one of its pandas. */
  kept: Playing | null;
  locale: PublicLocale;
  t: FaceCopy;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onAnswer: (answer: { pandaId: string; correct: boolean; photos: string[] }) => void;
  onKeep: (playing: Playing) => void;
  /** The round is not kept any longer. */
  onTaken: () => void;
}) {
  const [stage, size] = useSize();
  // Who starts out is asked for a famous one by name; later on it is one kind of round or the other.
  const [playing, setPlaying] = useState(() => kept ?? deal(pandas, memory, memory.known.length + memory.missed.length));
  useEffect(onTaken, [onTaken]);
  const { questions, step, found, round } = playing;
  const question = questions[step];
  const upcoming = questions[step + 1];
  useEffect(() => {
    if (upcoming) void fetchPhotos(upcoming);
  }, [upcoming]);
  const first = useRef(question);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let left = false;
    const start = () => { if (!left) setReady(true); };
    const late = window.setTimeout(start, PATIENCE);
    void (first.current ? fetchPhotos(first.current) : Promise.resolve()).finally(start);
    return () => {
      left = true;
      window.clearTimeout(late);
    };
  }, []);
  // The first question is there a while after the wall has gone.
  useEffect(() => {
    if (ready && size) headingRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new size is no reason to move the focus.
  }, [ready, size !== null, headingRef]);

  function go(to: Playing) {
    setPlaying(to);
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  }

  function tell(one: Found) {
    const { answer: { panda, photo }, beside, kind } = one.question;
    setPlaying({ ...playing, found: [...found, one] });
    // The cub it was is one more side of it.
    const photos = kind === "grow" && beside ? [photo, beside.photo] : [photo];
    onAnswer({ pandaId: panda.id, correct: !one.missed, photos: photos.map((each) => photoId(panda, each)) });
  }

  return (
    <section ref={stage} className={styles.stage} aria-labelledby="faces-title">
      {!ready || !size ? <h1 id="faces-title" className={styles.waiting}>{t.loading}</h1> : question ? (
        <Question key={`${round}-${step}`} question={question} step={step} steps={questions.length} size={size} seen={new Set(memory.seen)} today={visitorDay(new Date())} locale={locale} t={t} headingRef={headingRef} onFound={tell} onNext={() => go({ ...playing, step: step + 1 })} onAngles={() => onKeep({ ...playing, step: step + 1 })} />
      ) : <Finished found={found} locale={locale} t={t} headingRef={headingRef} onAgain={() => go(deal(pandas, memory, round + 1, questions))} />}
    </section>
  );
}
