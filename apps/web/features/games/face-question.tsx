/* eslint-disable @next/next/no-img-element -- the two layers have to be the same size to the pixel. */
"use client";

import { eyeIn, eyesAbove, eyesIn, faceClues, type FaceQuestion, faceWords, headIn, photoId, photosOf, type Rect, type Shown } from "@zhipanda/my-panda/questions";
import type { Route } from "next";
import Link from "next/link";
import { type CSSProperties, type RefObject, useEffect, useState } from "react";

import page from "@/components/ui/full-page.module.css";
import { widthOf } from "@/components/ui/panda-hero";
import { PandaIcon } from "@/components/ui/panda-icon";
import { creditIn } from "@/features/portraits/heroes";
import type { PublicLocale } from "@/lib/locales";

import type { FaceCopy } from "./face-copy";
import { frontUrl, Laid, LARGE, Outline, Patches, type Size } from "./face-photo";
import { FaceShare } from "./face-share";
import styles from "./face-question.module.css";

const MARK = "M14.5 2.5C7.5 1.5 2 9 1.5 17.5c-.4 7 5.5 10.5 10 6.5 3-2.6 2.5-5.5 5-9.5C20 9 20.5 3.3 14.5 2.5z";
/** How close each look at a single eye is; after these comes the whole face. */
const NEAR = [3.1, 1.7] as const;
const LAST_LOOK = NEAR.length;
/** How long a photo takes to its new place. The outline and the name wait for it. */
const GLIDE = 720;
/** What the others keep of a wide screen, side by side, once the right one is found. */
const ASIDE = 0.24;
/** A second press on 下一题 is not an answer to what comes up in its place. */
const SETTLE = 350;

const nameSize = (name: string, width: number, most: number) => Math.min(most, Math.floor(width / widthOf(name)));
const isWide = ({ width, height }: Size) => width >= 640 && width > height;

/** The name behind the head: how large its letters are, and how far down in the photo their foot is, a little below the top of the head. */
function bigName(name: string, { width }: Size, wide: boolean): { letters: number; foot: number } {
  const most = width * (wide ? 0.36 : 0.45);
  const letters = nameSize(name, width * 0.93, most);
  // Small letters would vanish behind the ears.
  return { letters, foot: LARGE.crown + 48 - 110 * (1 - letters / most) };
}

function cellAt(index: number, count: number, { width, height }: Size): Rect {
  if (isWide({ width, height })) return { left: (index * width) / count, top: 0, width: width / count, height };
  if (count < 4) return { left: 0, top: (index * height) / count, width, height: height / count };
  return { left: ((index % 2) * width) / 2, top: (Math.floor(index / 2) * height) / 2, width: width / 2, height: height / 2 };
}

/** Where the large photo lies once it is told whose it is: its eyes above the words, all of its name on the screen. */
function wholeIn({ panda, photo }: Shown, size: Size, wide: boolean): Rect {
  const full = headIn(photo, size.width, size.height);
  const large = photo.file === null;
  if (!large) return wide ? full : eyesAbove(photo, full, size.height - 290, size.height * 0.16);
  const { letters, foot } = bigName(panda.name, size, wide);
  const name = (foot * full.width) / LARGE.width - letters;
  const room = wide ? 24 : 60;
  const raised = wide ? full : eyesAbove(photo, full, size.height - 220, Math.max(0, full.top + name - room));
  return { ...raised, top: Math.min(0, Math.max(raised.top, room - name)) };
}

/** One small eye patch for every question of the round, pink up to this one. */
function Marks({ step, steps, t }: { step: number; steps: number; t: FaceCopy }) {
  return (
    <span className={styles.marks} role="img" aria-label={t.step(step + 1, steps)}>
      {Array.from({ length: steps }, (_, index) => <svg key={index} viewBox="0 0 22 28" data-on={index <= step ? "" : undefined}><path d={MARK} /></svg>)}
    </span>
  );
}

/** One of the photos, or of the pairs of eye patches, to choose from. The right one grows, and the others make room. */
function Cell({ kind, shown: { panda, photo }, index, rect, photoRect, state, t, onChoose, onGone }: {
  kind: FaceQuestion["kind"];
  shown: Shown;
  index: number;
  rect: Rect;
  photoRect: Rect;
  state: "open" | "out" | "right" | "rest";
  t: FaceCopy;
  onChoose: () => void;
  onGone: () => void;
}) {
  const patches = kind === "match" && state !== "right";
  const out = state === "out";
  return (
    <div className={styles.cell} data-state={state} data-patches={patches ? "" : undefined} style={{ ...rect }}>
      {patches ? <Patches photo={photo} className={styles.pair} /> : <Laid slug={panda.slug} photo={photo} rect={photoRect} onGone={onGone} />}
      {!patches && photoRect.top + photoRect.height < rect.height - 1 ? <span className={styles.edge} style={{ top: photoRect.top + photoRect.height }} /> : null}
      {state === "open" || out ? <button type="button" aria-label={out ? t.notThis(panda.name) : kind === "match" ? t.pair(index + 1) : t.photo(index + 1)} aria-disabled={out} onClick={out ? undefined : onChoose} /> : null}
      {out || state === "rest" ? <b aria-hidden="true">{panda.name}</b> : null}
    </div>
  );
}

/** What is asked, on a black eye patch where the photos meet. It may hold a face to be compared with them. */
function Asked({ question, wrong, size, wide, today, locale, t, headingRef, onGone }: { question: FaceQuestion; wrong: readonly Shown["panda"][]; size: Size; wide: boolean; today: number; locale: PublicLocale; t: FaceCopy; headingRef: RefObject<HTMLHeadingElement | null>; onGone: () => void }) {
  const { kind, answer, beside, options } = question;
  const { ask, lead } = faceWords(question, today, locale);
  const last = wrong.at(-1);
  const again = last ? (kind === "match" ? t.notPair : t.notPhoto)(last.name) : null;
  const held = kind === "match" || kind === "line" ? answer : beside;
  const side = Math.min(size.width * (wide ? 0.22 : 0.56), size.height * (wide ? 0.38 : 0.27));
  const heading = (words: string, style?: CSSProperties) => <h1 ref={headingRef} id="faces-title" tabIndex={-1} aria-label={ask} style={style}>{words}</h1>;
  const { name } = answer.panda;
  return (
    <div className={styles.asked} style={!wide && options.length === 3 ? { top: `${-100 / 6}%` } : undefined}>
      {held ? (
        <>
          <Held kind={kind} shown={held} side={side} t={t} onGone={onGone} />
          <div className={`${styles.patch} ${styles.flat}`} data-shaken={wrong.length || undefined} style={{ marginTop: -side * 0.17 }}>
            {heading(again ?? ask)}
            <p role="status" className="sr-only">{again}</p>
          </div>
        </>
      ) : (
        <div className={styles.patch} data-shaken={wrong.length || undefined}>
          {kind === "clue" ? (
            <>
              <ul>{faceClues(answer.panda, today, locale).map((clue) => <li key={clue}>{clue}</li>)}</ul>
              <h1 ref={headingRef} id="faces-title" className={styles.lead} tabIndex={-1} aria-label={ask}>{again ?? lead}</h1>
              <p role="status" className="sr-only">{again}</p>
            </>
          ) : (
            <>
              <p role="status" className={styles.lead}>{again ?? lead}</p>
              {heading(name, { fontSize: wide ? nameSize(name, size.width * 0.4, Math.min(size.width * 0.075, size.height * 0.13)) : nameSize(name, size.width * 0.56, Math.max(64, size.width * 0.12)) })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Held({ kind, shown: { panda, photo }, side, t, onGone }: { kind: FaceQuestion["kind"]; shown: Shown; side: number; t: FaceCopy; onGone: () => void }) {
  const line = kind === "line";
  const rect = headIn(photo, side, side);
  return (
    <div className={styles.held} role="img" aria-label={line ? t.eyes : kind === "grow" ? t.cub : kind === "mom" ? panda.name : t.face} data-line={line ? "" : undefined} style={{ width: side, height: side }}>
      {line ? <Patches photo={photo} /> : <><Laid slug={panda.slug} photo={photo} rect={rect} onGone={onGone} />{kind === "angle" ? <Outline photo={photo} rect={rect} /> : null}</>}
    </div>
  );
}

export interface Found {
  question: FaceQuestion;
  /** It took more than one try. */
  missed: boolean;
}

/** One question over the whole stage, from asking to the panda behind it. */
export function Question({ question, step, steps, size, seen, today, locale, t, headingRef, onFound, onNext, onAngles }: {
  question: FaceQuestion;
  step: number;
  steps: number;
  size: Size;
  seen: ReadonlySet<string>;
  today: number;
  locale: PublicLocale;
  t: FaceCopy;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onFound: (found: Found) => void;
  onNext: () => void;
  /** Off to all the photos of the panda just found. */
  onAngles: () => void;
}) {
  const { kind, answer, options } = question;
  const { panda, photo } = answer;
  const [wrong, setWrong] = useState<readonly Shown["panda"][]>([]);
  const [told, setTold] = useState(false);
  const [look, setLook] = useState(kind === "eye" ? 0 : LAST_LOOK);
  const [gone, setGone] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), SETTLE);
    return () => window.clearTimeout(timer);
  }, []);
  const { ask, fact } = faceWords(question, today, locale);
  const last = wrong.at(-1);
  const wide = isWide(size);
  const single = kind === "eye" || kind === "name";
  const large = photo.file === null;

  // On a wide screen the words stand beside the photo, else they lie on its foot.
  const words = Math.min(460, Math.max(300, size.width * 0.32));
  const aside = wide && !single ? size.width * ASIDE : 0;
  const pane: Size = !wide ? size : { width: Math.min(size.height * 0.86, single ? size.width * 0.56 : size.width - aside - words), height: size.height };
  const whole = wholeIn(answer, pane, wide);
  const near = look < LAST_LOOK
    ? eyeIn(photo, pane.width, pane.height, NEAR[look]!, wide ? 0.5 : 0.33)
    : wide ? whole : eyesAbove(photo, headIn(photo, pane.width, pane.height), size.height - 330, size.height * 0.16);
  const strip = aside / Math.max(1, options.length - 1);

  function choose(shown: Shown) {
    if (shown.panda.id === panda.id) {
      setTold(true);
      onFound({ question, missed: wrong.length > 0 });
      // The heading says who it is, and what comes after it is new.
      requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
      return;
    }
    setWrong([...wrong, shown.panda]);
    setLook(Math.min(LAST_LOOK, look + 1));
  }

  const { letters, foot } = bigName(panda.name, pane, wide);
  const byLook = kind === "eye" && wrong.length <= LAST_LOOK;
  const praise = byLook ? t.looks[look]! : wrong.length > 0 ? t.itIs(panda.name) : t.right;
  const photos = photosOf(panda);
  const others = options.filter((shown) => shown !== answer);
  return (
    <div className={styles.question} data-wide={wide ? "" : undefined} data-told={told ? "" : undefined} data-kind={kind} style={{ "--aside": `${aside}px`, "--pane": `${pane.width}px`, pointerEvents: settled ? undefined : "none" } as CSSProperties}>
      {/* Before the photos, so that they come next for whoever goes on with the keyboard. */}
      {single || told ? null : <Asked question={question} wrong={wrong} size={size} wide={wide} today={today} locale={locale} t={t} headingRef={headingRef} onGone={() => setGone(true)} />}
      {single ? (
        <div className={styles.pane} role="img" aria-label={told ? panda.name : kind === "eye" && look === 0 ? t.oneEye : t.face}>
          <Laid slug={panda.slug} photo={photo} rect={told ? whole : near} onGone={() => setGone(true)} />
        </div>
      ) : (
        <div role="group" aria-label={t.options}>
          {options.map((shown, index) => {
            const right = told && shown === answer;
            const rect = right
              ? { left: aside, top: 0, ...pane }
              : told && wide ? { left: others.indexOf(shown) * strip, top: 0, width: strip, height: size.height } : cellAt(index, options.length, size);
            const lying = headIn(shown.photo, rect.width, rect.height);
            // On a wide screen the question lies over the foot of the photos.
            const open = kind === "angle" ? eyesIn(shown.photo, rect.width, rect.height, 0.74) : wide ? eyesAbove(shown.photo, lying, size.height * 0.64, size.height * 0.2) : lying;
            return (
              <Cell
                key={photoId(shown.panda, shown.photo)}
                kind={kind}
                shown={shown}
                index={index}
                rect={rect}
                photoRect={right ? whole : told ? lying : open}
                state={right ? "right" : told ? "rest" : wrong.includes(shown.panda) ? "out" : "open"}
                t={t}
                onChoose={() => choose(shown)}
                onGone={() => setGone(true)}
              />
            );
          })}
        </div>
      )}

      {told ? (
        <>
          <div className={styles.pane} aria-hidden="true">
            {large ? (
              <>
                <span className={styles.name} style={{ top: whole.top + (foot * whole.width) / LARGE.width - letters * 0.93, fontSize: letters }}>{panda.name}</span>
                <img className={styles.front} src={frontUrl(panda.slug)} alt="" style={{ left: whole.left, top: whole.top, width: whole.width, height: (LARGE.front * whole.width) / LARGE.width }} />
              </>
            ) : null}
            <Outline photo={photo} rect={whole} wait={GLIDE} />
            <span className={styles.shade} />
            {whole.top + whole.height < size.height ? <span className={styles.edge} style={{ top: whole.top + whole.height }} /> : null}
          </div>
          <div className={styles.told}>
            <h1 ref={headingRef} id="faces-title" tabIndex={-1} className={large && !wide ? (byLook ? styles.title : "sr-only") : undefined} style={large ? undefined : { fontSize: nameSize(panda.name, wide ? words - 80 : size.width - 44, wide ? 84 : 76) }}>
              {large ? praise : panda.name}{large && praise !== t.itIs(panda.name) ? <span className="sr-only">{`${locale === "zh" ? "，" : ". "}${t.itIs(panda.name)}`}</span> : null}
            </h1>
            <Link className={styles.fact} href={`/${locale}/pandas/${panda.slug}` as Route} aria-label={fact ? `${fact}${locale === "zh" ? "。" : ". "}${t.story(panda.name)}` : t.story(panda.name)}>{fact || t.itsStory}<PandaIcon name="go" /></Link>
            <div className={styles.row}>
              <button type="button" className={page.primary} onClick={onNext}>{step === steps - 1 ? t.finish : t.next}</button>
              {large || photo.eyes ? <button type="button" className={styles.icon} aria-label={t.share} title={t.share} onClick={() => setSharing(true)}><PandaIcon name="share" /></button> : null}
            </div>
            <div className={styles.small}>
              <small>{t.credit(creditIn(photo.by, locale))}</small>
              <a href={`#${panda.slug}`} onClick={onAngles}>{t.angles(photos.filter((one) => seen.has(photoId(panda, one))).length, photos.length)}</a>
            </div>
          </div>
        </>
      ) : single ? (
        <div className={styles.names}>
          <h1 ref={headingRef} id="faces-title" tabIndex={-1}>{ask}</h1>
          <div className={styles.hint}>
            <p role="status">{last ? t.notName(last.name) : kind === "name" ? t.whole : t.hints[look]}</p>
            {look < LAST_LOOK ? <button type="button" onClick={() => setLook(look + 1)}>{t.farther}</button> : null}
          </div>
          <div className={styles.choices} role="group" aria-label={t.options}>
            {options.map((shown) => {
              const out = wrong.includes(shown.panda);
              return <button key={shown.panda.id} type="button" aria-disabled={out} style={{ fontSize: nameSize(shown.panda.name, pane.width * (wide ? 0.32 : 0.42), wide ? Math.min(58, size.height * 0.075) : 36) }} onClick={() => (out ? undefined : choose(shown))}>{shown.panda.name}</button>;
            })}
          </div>
        </div>
      ) : null}

      <div className={styles.top}>
        <a href="#wall" className={styles.icon} aria-label={t.leave} title={t.leave}><PandaIcon name="cross" /></a>
        <Marks step={step} steps={steps} t={t} />
      </div>
      {gone && !told ? <div className={styles.gone} role="alert"><p>{t.gone}</p><button type="button" className={page.primary} onClick={onNext}>{t.skip}</button></div> : null}
      {sharing ? <FaceShare slug={panda.slug} photo={photo} looks={byLook ? look : null} locale={locale} t={t} onClose={() => setSharing(false)} /> : null}
    </div>
  );
}
