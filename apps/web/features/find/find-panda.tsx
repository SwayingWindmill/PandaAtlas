"use client";

import { visitorDay } from "@zhipanda/my-panda";
import { FamilyTree, KIN_WORDS, type KinWord } from "@zhipanda/my-panda/family";
import { PandaFinder, type Found, type PlaceToFind } from "@zhipanda/my-panda/find";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import { useRecentPandas } from "@/features/preferences/recent-pandas";
import type { PublicLocale } from "@/lib/locales";

import { findCopy, type FindCopy } from "./find-copy";
import { findIndexState, loadFindIndex, subscribeToFindIndex, type FindIndex, type FindPanda, type IndexState } from "./find-index";
import { FindStage, type Shot } from "./find-stage";
import { aboutPanda, saidNicknames } from "./find-words";
import styles from "./find.module.css";

export const FIND_MAX_LENGTH = 40;
const SHOWN = 30;
/** With fewer hits than this there is room for the family of the chosen one. */
const ROOM_FOR_FAMILY = 6;
const FAMILY_SHOWN = 12;
const RECENT_SHOWN = 8;
/** Narrower than this the chosen row is the picture above the list, so choosing by hover would move the list under the mouse. */
const SIDE_BY_SIDE = "(width > 820px)";
/** Who is in the picture before anything is typed. */
const WELCOME = "he-hua-chengdu";

type Hit = Found<FindPanda, PlaceToFind>;
type Finder = PandaFinder<FindPanda, PlaceToFind>;

interface Context {
  finder: Finder;
  locale: PublicLocale;
  t: FindCopy;
  today: number;
  placeName: (slug: string | null) => string | null;
}

const hitId = (hit: Hit) => (hit.kind === "panda" ? `panda-${hit.panda.slug}` : `place-${hit.place.slug}`);
const hitHref = (hit: Hit, locale: PublicLocale) => (hit.kind === "panda" ? `/${locale}/pandas/${hit.panda.slug}` : `/${locale}/places/${hit.place.slug}`);

const smallFace = ({ face, photo, focus }: FindPanda) => (face ? { src: face, focus: null } : { src: photo, focus });

/** The letters that were typed, underlined where they stand in a name. */
function Marked({ text, query }: { text: string; query: string }) {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (!query || at < 0) return text;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}

/** Why it was found, and who it is. */
function Why({ hit, query, context }: { hit: Hit; query: string; context: Context }) {
  const { t, placeName, today } = context;
  if (hit.kind === "place") return t.residents(hit.residents.length);
  const { panda, by, word } = hit;
  const home = placeName(panda.home);
  if (by === "born" && panda.born) return [t.bornOn(panda.born), home && t.livesAt(home)].filter(Boolean).join(t.comma);
  const about = aboutPanda(panda, home, today, t);
  const before = by === "nickname" ? t.calledBefore : by === "also" ? t.alsoBefore : null;
  const reason = before && word ? <>{before}<Marked text={word} query={query} /></> : by === "latin" && panda.latin !== panda.name ? panda.latin : null;
  return <>{reason}{reason && about ? t.comma : null}{about}</>;
}

function shotOf(hit: Hit, context: Context): Shot | null {
  const { locale, t, placeName, today } = context;
  const href = hitHref(hit, locale);
  if (hit.kind === "place") {
    const [panda] = hit.residents;
    if (!panda) return null;
    return {
      id: hitId(hit),
      panda,
      word: hit.place.name,
      href,
      action: t.see(hit.place.name),
      credit: `${t.inPhoto(panda.name)}${panda.credit ? t.credit(panda.credit) : ""}`,
      text: (
        <>
          <p className={styles.lead}>{t.residents(hit.residents.length)}</p>
          <div className={styles.residents}>{hit.residents.slice(0, 6).map((resident) => <PandaFace key={resident.slug} {...smallFace(resident)} />)}</div>
        </>
      ),
    };
  }
  const { panda } = hit;
  const about = aboutPanda(panda, placeName(panda.home), today, t);
  const nicknames = saidNicknames(panda.nicknames, locale);
  return {
    id: hitId(hit),
    panda,
    word: panda.name,
    href,
    action: t.see(panda.name),
    credit: panda.photo && panda.credit ? t.credit(panda.credit) : null,
    text: (
      <>
        {nicknames.length ? <p className={styles.lead}>{t.called(nicknames)}</p> : null}
        {about ? <p>{about}</p> : null}
      </>
    ),
  };
}

/** Those nearest to a panda, the nearest first. */
function familyOf(tree: FamilyTree<FindPanda>, slug: string): Array<{ panda: FindPanda; word: KinWord }> {
  const at = tree.find(slug);
  const family = tree.familyOf(at);
  const parents = ([["mother", family.mother], ["father", family.father]] as const).flatMap(([word, link]) => (link ? [{ ...link, word: word as KinWord }] : []));
  const siblings = [...family.full, ...family.sameMother, ...family.sameFather].map((kin) => ({ ...kin, word: tree.siblingWord(at, kin.at) as KinWord }));
  const twins = siblings.filter((kin) => kin.word.startsWith("twin"));
  const children = family.children.map((kin) => ({ ...kin, word: tree.childWord(kin.at) as KinWord }));
  return [...parents, ...twins, ...children, ...siblings.filter((kin) => !twins.includes(kin))]
    // What is not confirmed is told on the family page, with its mark.
    .filter((kin) => kin.sure)
    .map((kin) => ({ panda: tree.pandas[kin.at]!, word: kin.word }));
}

function FaceLinks({ pandas, locale, onLeave }: { pandas: ReadonlyArray<{ panda: FindPanda; word?: string }>; locale: PublicLocale; onLeave: (event: MouseEvent) => void }) {
  return (
    <ul className={styles.faces}>
      {pandas.map(({ panda, word }) => (
        <li key={panda.slug}>
          <Link href={`/${locale}/pandas/${panda.slug}` as Route} onClick={onLeave}>
            <PandaFace {...smallFace(panda)} lazy />
            {panda.name}
            {word ? <small>{word}</small> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Before anything is typed: who was seen lately, and what can be typed. */
function Idle({ context, onAsk, onLeave }: { context: Context; onAsk: (query: string) => void; onLeave: (event: MouseEvent) => void }) {
  const { finder, locale, t, today } = context;
  const recent = useRecentPandas()
    // Older visits were kept under a slug instead of the ID.
    .flatMap((id) => finder.pandas.find((panda) => panda.id === id || panda.slug === id) ?? [])
    .slice(0, RECENT_SHOWN);
  const ways = t.wayList.map(([query, what]) => ({
    query,
    what,
    pandas: finder.find(query, today).flatMap((hit) => (hit.kind === "panda" ? [hit.panda] : [])).slice(0, 3),
  })).filter((way) => way.pandas.length > 0);
  return (
    <>
      {recent.length ? <><h2>{t.recent}</h2><FaceLinks pandas={recent.map((panda) => ({ panda }))} locale={locale} onLeave={onLeave} /></> : null}
      <h2>{t.ways}</h2>
      {ways.map(({ query, what, pandas }) => (
        <button key={query} type="button" className={styles.way} onClick={() => onAsk(query)}>
          <b>{query}</b>
          <span>{what}</span>
          <span className={styles.wayFaces}>{pandas.map((panda) => <PandaFace key={panda.slug} {...smallFace(panda)} />)}</span>
        </button>
      ))}
      <Link href={`/${locale}/pandas` as Route} className={styles.byPhoto} onClick={onLeave}>{t.noName}<PandaIcon name="go" /></Link>
    </>
  );
}

function useFindIndex(locale: PublicLocale): IndexState {
  return useSyncExternalStore(subscribeToFindIndex, () => findIndexState(locale), () => "loading" as const);
}

/** A large field to type in, what it finds, and a picture of the chosen one. */
export function FindPandaWorkspace({ locale, query: asked = "", onAsk, close, onLeave }: {
  locale: PublicLocale;
  query?: string;
  /** Something else is asked for. */
  onAsk?: (query: string) => void;
  /** What closes it, when it lies over a page. */
  close?: ReactNode;
  /** Somebody goes to another page. */
  onLeave: () => void;
}) {
  const t = findCopy[locale];
  const index = useFindIndex(locale);
  const [typed, setTyped] = useState(asked);
  const [query, setQuery] = useState(asked);
  const [chosen, setChosen] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const id = useId();

  useEffect(() => loadFindIndex(locale), [locale]);

  const ready = typeof index === "string" ? null : index;
  const model = useMemo(() => ready && {
    tree: new FamilyTree(ready.pandas),
    context: contextOf(ready, locale, t),
  }, [ready, locale, t]);

  const text = query.trim();
  const found = useMemo(() => (model && text ? model.context.finder.find(text, model.context.today).slice(0, SHOWN) : []), [model, text]);
  const near = useMemo((): Hit[] => (model && text && !found.length
    ? model.context.finder.near(text).map((panda) => ({ kind: "panda", panda, by: "name", word: null })) : []), [model, text, found]);
  const hits = found.length ? found : near;
  const hit = hits[Math.min(chosen, hits.length - 1)];
  const welcome = model?.context.finder.pandas.find((panda) => panda.slug === WELCOME) ?? model?.context.finder.pandas[0];
  const shot = model && (hit ?? (welcome && !text ? { kind: "panda" as const, panda: welcome, by: "name" as const, word: null } : null));
  const picture = shot ? shotOf(shot, model.context) : null;
  const family = model && hit?.kind === "panda" && hits.length < ROOM_FOR_FAMILY ? familyOf(model.tree, hit.panda.slug).slice(0, FAMILY_SHOWN) : [];

  const ask = (next: string) => {
    setTyped(next);
    setQuery(next);
    setChosen(0);
    onAsk?.(next.trim());
  };
  const choose = (next: number) => {
    setChosen(next);
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
  };
  const leave = (event: MouseEvent) => {
    // The page opens in another tab or window, and this one stays as it is.
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) onLeave();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // Safari ends the composition before the Enter that confirms it, and marks that one with 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229 || !hits.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      choose((Math.min(chosen, hits.length - 1) + (event.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
    }
    if (event.key === "Enter" && hit) {
      event.preventDefault();
      onLeave();
      router.push(hitHref(hit, locale) as Route);
    }
  };

  return (
    <div className={styles.find} data-idle={text ? undefined : ""}>
      <div className={styles.field}>
        <PandaIcon name="find" />
        <input
          ref={field}
          type="text"
          role="combobox"
          aria-label={t.title}
          aria-expanded={hits.length > 0}
          aria-controls={hits.length ? `${id}-list` : undefined}
          aria-autocomplete="list"
          aria-activedescendant={hit ? `${id}-${hits.indexOf(hit)}` : undefined}
          placeholder={t.placeholder}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          maxLength={FIND_MAX_LENGTH}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            // Half-written pinyin is not what is asked for.
            if (!(event.nativeEvent as InputEvent).isComposing) ask(event.target.value);
          }}
          onCompositionEnd={(event) => ask(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
        {close}
      </div>
      <div className={styles.body}>
        <p className="sr-only" role="status">{model && text ? (found.length ? t.count(found.length) : t.none(text, near.length > 0)) : ""}</p>
        {index === "loading" ? <p className={styles.note}>{t.loading}</p> : null}
        {index === "failed" ? (
          <div className={styles.note} role="alert">
            <p>{t.failed}</p>
            <button type="button" className={styles.byPhoto} onClick={() => loadFindIndex(locale)}>{t.retry}</button>
          </div>
        ) : null}
        {model && !text ? <Idle context={model.context} onLeave={leave} onAsk={(next) => {
          ask(next);
          field.current?.focus();
        }} /> : null}
        {model && text && !found.length ? <p className={styles.none} aria-hidden="true">{t.none(text, near.length > 0)}</p> : null}
        {model && hits.length ? (
          <div className={styles.list} id={`${id}-list`} role="listbox" aria-label={t.found}>
            {hits.map((item, at) => (
              <Link
                key={hitId(item)}
                id={`${id}-${at}`}
                role="option"
                aria-selected={item === hit}
                tabIndex={-1}
                href={hitHref(item, locale) as Route}
                prefetch={false}
                onClick={leave}
                onPointerMove={(event) => {
                  if (event.pointerType === "mouse" && item !== hit && matchMedia(SIDE_BY_SIDE).matches) setChosen(at);
                }}
              >
                {item.kind === "panda" ? <PandaFace {...smallFace(item.panda)} lazy={at > 8} /> : <span className={styles.pin}><PandaIcon name="pin" /></span>}
                <span className={styles.rowText}>
                  <b><Marked text={item.kind === "panda" ? item.panda.name : item.place.name} query={text} /></b>
                  <span><Why hit={item} query={text} context={model.context} /></span>
                </span>
                <PandaIcon name="go" />
              </Link>
            ))}
          </div>
        ) : null}
        {model && family.length && hit?.kind === "panda" ? (
          <>
            <h2>{t.family(hit.panda.name)}</h2>
            <FaceLinks pandas={family.map(({ panda, word }) => ({ panda, word: KIN_WORDS[locale][word] }))} locale={locale} onLeave={leave} />
          </>
        ) : null}
        {model && text && !found.length ? <Link href={`/${locale}/pandas` as Route} className={styles.byPhoto} onClick={leave}>{t.byPhoto}<PandaIcon name="go" /></Link> : null}
      </div>
      <p className={styles.keys} aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd>{t.keys[0]}</span>
        <span><kbd>{locale === "zh" ? "回车" : "Enter"}</kbd>{t.keys[1]}</span>
        {close ? <span><kbd>Esc</kbd>{t.keys[2]}</span> : null}
      </p>
      {picture ? <FindStage shot={picture} onLeave={leave} /> : <div className={styles.stage} />}
    </div>
  );
}

function contextOf(index: FindIndex, locale: PublicLocale, t: FindCopy): Context {
  const names = new Map(index.places.map((place) => [place.slug, place.name]));
  return {
    finder: new PandaFinder(index.pandas, index.places),
    locale,
    t,
    today: visitorDay(new Date()),
    placeName: (slug) => (slug ? names.get(slug) ?? null : null),
  };
}
