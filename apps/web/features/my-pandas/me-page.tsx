"use client";

import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { FaceGrid, FaceItem } from "@/components/ui/face-grid";
import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import { favoritesQueryOptions, gameAttemptsQueryOptions, seenPandasQueryOptions } from "@/features/fan/api/queries";
import { privateReadStatus, signInHref, useFanSession, type PrivateReadStatus } from "@/features/fan/api/session";
import { dueFaces, FACE_MEMORY_KEY, parseFaceMemory, readFaceMemory } from "@/features/games/face-memory";
import { PandaToday } from "@/features/my-panda/panda-today";
import { useMyPandaCard } from "@/features/my-panda/use-my-panda-card";
import { byNextBirthday, MAX_FACES } from "@/features/my-pandas/panda-face-card";
import { useFaces } from "@/features/my-pandas/use-faces";
import { clearRecentPandas, useRecentPandas } from "@/features/preferences/recent-pandas";
import { isEngagementUiEnabled } from "@/lib/feature-flags";
import { focusHeading } from "@/lib/focus-heading";
import type { PublicLocale } from "@/lib/locales";
import { visitorDay } from "@zhipanda/my-panda";
import { useNow } from "@/lib/my-panda/my-panda-store";
import { useWantedPlaces } from "@/lib/my-panda/wanted-places";

import styles from "./me-page.module.css";

const copy = {
  zh: {
    title: "我的熊猫",
    mine: (name: string) => `我的${name}`,
    none: "选一只放在这里，每次来都能看到它今天多大、正在干什么。",
    lost: (name: string) => `找不到${name}的资料了，再选一只吧。`,
    choose: "选一只熊猫",
    all: "从全部熊猫里选",
    open: (name: string) => `看看${name}`,
    change: "换一只",
    livesAt: (place: string) => `住在${place}`,
    credit: (name: string) => `照片来自 ${name}`,
    noScript: "这一页要打开 JavaScript 才能用。",
    known: "认识的熊猫",
    knownCount: (count: number) => `已经认识 ${count} 只了。`,
    knownNone: "认对一张脸，那只熊猫就会到这里来。",
    due: (count: number) => `有 ${count} 张没认出来的脸，在等你再认一次。`,
    again: "再认一次",
    play: "去认脸",
    favorites: "收藏的熊猫",
    favoritesNone: "在熊猫的页面上点“收藏”，它就会到这里来。",
    favoritesOrder: "快过生日的排在前面。",
    birthdayIn: (days: number) => (days ? `${days} 天后生日` : "今天生日"),
    signedOut: "登录以后，收藏的和见过的熊猫都会在这里，换了手机也在。",
    signIn: "登录",
    seen: "见过的熊猫",
    seenNone: "亲眼见过哪只，就在它的页面上记下来。",
    seenAll: "去过的地方和见面的日子",
    wanted: "想去的地方",
    wantedLead: "点一个，看看它现在开着没有，怎么去。",
    recent: "最近看过",
    clear: "清空",
    browse: "看看全部熊猫",
    more: "再看一些",
    loading: "正在找它们的照片……",
    failed: "熊猫的照片没加载出来。",
    unavailable: "收藏和见过的熊猫暂时读不出来。",
    retry: "再试一次",
    links: "我的其他页面",
    todayFailed: "它今天的情况没读出来。",
    knownFailed: "账号里存的脸暂时读不出来。",
    reading: "正在读取……",
    cleared: "清空了。",
  },
  en: {
    title: "My Pandas",
    mine: (name: string) => `My ${name}`,
    none: "Choose a panda, and every visit shows how old it is today and what it is doing.",
    lost: (name: string) => `We no longer have a page for ${name}. Choose another panda.`,
    choose: "Choose a panda",
    all: "Choose from all pandas",
    open: (name: string) => `Meet ${name}`,
    change: "Change panda",
    livesAt: (place: string) => `Lives at ${place}`,
    credit: (name: string) => `Photo: ${name}`,
    noScript: "This page needs JavaScript.",
    known: "Pandas I know",
    knownCount: (count: number) => `${count} ${count === 1 ? "panda" : "pandas"} so far.`,
    knownNone: "Name a face right, and that panda comes here.",
    due: (count: number) => (count === 1 ? "One face you missed is waiting for another try." : `${count} faces you missed are waiting for another try.`),
    again: "Try again",
    play: "Name a face",
    favorites: "My favorites",
    favoritesNone: "Favorite a panda on its page, and it comes here.",
    favoritesOrder: "The next birthday comes first.",
    birthdayIn: (days: number) => (days ? `Birthday in ${days} ${days === 1 ? "day" : "days"}` : "Birthday today"),
    signedOut: "Sign in to keep your favorites and the pandas you have seen here, on every device.",
    signIn: "Sign in",
    seen: "Pandas I have seen",
    seenNone: "When you have seen a panda in person, note it on that panda's page.",
    seenAll: "Places I visited and days we met",
    wanted: "Places to go",
    wantedLead: "Pick one to see whether it is open now, and how to get there.",
    recent: "Looked at lately",
    clear: "Clear",
    browse: "See all pandas",
    more: "Show more",
    loading: "Looking for their photos…",
    failed: "The panda photos did not load.",
    unavailable: "Your favorites and the pandas you have seen cannot be read right now.",
    retry: "Try again",
    links: "My other pages",
    todayFailed: "How it is today did not load.",
    knownFailed: "The faces kept in your account cannot be read right now.",
    reading: "Loading…",
    cleared: "Cleared.",
  },
} as const;

type Copy = (typeof copy)[PublicLocale];

const subscribeToStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

function readFaces(): string | null {
  try {
    return window.localStorage.getItem(FACE_MEMORY_KEY);
  } catch {
    // Storage is blocked: what was learnt on this visit is still known.
    return JSON.stringify(readFaceMemory());
  }
}

function Mine({ locale, t }: { locale: PublicLocale; t: Copy }) {
  const [lost, setLost] = useState<string | null>(null);
  const { panda, failed, retry } = useMyPandaCard({ locale, onLost: setLost });
  // The page comes from a server that cannot know the choice, so it says nothing about it until the browser does.
  const ready = useNow() !== null;
  const home = panda?.status !== "alive" ? null : panda.placeName ? t.livesAt(panda.placeName) : panda.lastRecordLine;

  return (
    <section className={styles.mine} aria-labelledby="me-title">
      <figure>
        {panda?.photo
          ? <PandaFace key={panda.slug} src={panda.photo.src} focus={panda.focus} className={styles.bigFace} />
          : <span className={`${styles.bigFace} ${styles.noFace}`}><ZhiPandaMark className="w-1/2" /></span>}
        {panda?.photo?.credit ? <figcaption>{t.credit(panda.photo.credit)}</figcaption> : null}
      </figure>
      <div>
        <h1 id="me-title" data-long={panda && panda.name.length > 4 ? "" : undefined}>{panda ? t.mine(panda.name) : t.title}</h1>
        <noscript><p className={styles.lead}>{t.noScript}</p></noscript>
        <p role="status" className={lost && !panda ? styles.lead : "sr-only"}>{lost && !panda ? t.lost(lost) : null}</p>
        {panda ? (
          <>
            {home ? <p className={styles.lead}>{home}</p> : null}
            {failed ? <Failure message={t.todayFailed} t={t} onRetry={retry} /> : null}
            <PandaToday
              locale={locale}
              status={panda.status}
              statusDoubt={panda.statusDoubt}
              birthDate={panda.birthDate}
              city={panda.city}
              timeZone={panda.timeZone}
            />
            <div className={styles.actions}>
              <Link href={panda.href as Route} className={page.primary}>{t.open(panda.name)}</Link>
              <Link href={`/${locale}/pandas` as Route} className={page.quiet}>{t.change}</Link>
            </div>
          </>
        ) : ready ? (
          <>
            {lost ? null : <p className={styles.lead}>{t.none}</p>}
            <div className={styles.actions}>
              <Link href={`/${locale}` as Route} className={page.primary}><PandaIcon name="heart" />{t.choose}</Link>
              <Link href={`/${locale}/pandas` as Route} className={page.quiet}>{t.all}</Link>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

/** Rows of faces, a page at a time. `byBirthday` puts the pandas whose birthday comes first in front. */
function Faces({ ids, locale, t, label, byBirthday = false, note }: {
  ids: string[];
  locale: PublicLocale;
  t: Copy;
  label: string;
  byBirthday?: boolean;
  note?: (pandaId: string) => string | null;
}) {
  const [shown, setShown] = useState(MAX_FACES);
  const now = useNow();
  // Sorting needs every panda; otherwise only those on the page are asked for.
  const { faces, loading, failed, retry } = useFaces(byBirthday ? ids : ids.slice(0, shown), locale, { birthdays: byBirthday });
  const grid = useRef<HTMLUListElement>(null);
  const firstNew = useRef<number | null>(null);
  // The keyboard goes on from the first of the new faces, also when the button has gone.
  useEffect(() => {
    if (firstNew.current === null || loading) return;
    const face = grid.current?.querySelectorAll<HTMLElement>("li > a")[firstNew.current];
    if (face) face.focus();
    else focusHeading(grid.current);
    firstNew.current = null;
  }, [loading, shown]);
  const sorted = byBirthday && now
    ? byNextBirthday(faces, visitorDay(now))
    : faces.map((face) => ({ ...face, days: null }));

  return (
    <>
      <FaceGrid label={label} ref={grid}>
        {sorted.slice(0, shown).map((face) => (
          <FaceItem
            key={face.id}
            href={`/${locale}/pandas/${face.slug}`}
            name={face.name}
            photo={face.photo}
            focus={face.focus}
            ringed={face.days === 0}
            note={face.days === null ? note?.(face.id) : t.birthdayIn(face.days)}
          />
        ))}
      </FaceGrid>
      {loading ? <p role="status">{t.loading}</p> : null}
      {failed ? <Failure message={t.failed} t={t} onRetry={retry} /> : null}
      {ids.length > shown ? (
        <button
          type="button"
          className={page.quiet}
          aria-disabled={loading}
          onClick={() => {
            if (loading) return;
            firstNew.current = Math.min(shown, faces.length);
            setShown(shown + MAX_FACES);
          }}
        >
          {t.more}
        </button>
      ) : null}
    </>
  );
}

function Failure({ message, t, onRetry }: { message: string; t: Copy; onRetry: () => void }) {
  return (
    <p role="alert" className={styles.failure}>
      {message}
      <button
        type="button"
        className={page.quiet}
        onClick={(event) => {
          focusHeading(event.currentTarget);
          onRetry();
        }}
      >
        <PandaIcon name="again" />{t.retry}
      </button>
    </p>
  );
}

function Section({ id, title, lead, action, headingRef, children }: { id: string; title: string; lead?: string | null; action?: ReactNode; headingRef?: Ref<HTMLHeadingElement>; children?: ReactNode }) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <header>
        <div>
          <h2 id={`${id}-title`} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h2>
          {lead ? <p className={styles.lead}>{lead}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/** The faces a visitor can put a name to: those of this browser, and those named right in the rounds the account keeps. */
function Known({ status, named, onRetry, locale, t }: {
  status: PrivateReadStatus;
  named: string[];
  onRetry: () => void;
  locale: PublicLocale;
  t: Copy;
}) {
  const raw = useSyncExternalStore(subscribeToStorage, readFaces, () => null);
  const memory = useMemo(() => parseFaceMemory(raw), [raw]);
  const now = useNow();
  const ids = [...new Set([...[...memory.known].reverse(), ...named])];
  const due = now ? dueFaces(memory, locale, visitorDay(now)).length : 0;
  const unread = status === "loading" || status === "blocked" || status === "unavailable";

  return (
    <Section
      id="known"
      title={t.known}
      lead={due ? t.due(due) : ids.length ? t.knownCount(ids.length) : status === "loading" ? t.reading : unread ? null : t.knownNone}
      action={(
        <Link href={`/${locale}/games/guess` as Route} className={due ? page.primary : page.solid}>
          {due ? <><PandaIcon name="again" />{t.again}</> : t.play}
        </Link>
      )}
    >
      {status === "blocked" || status === "unavailable" ? <Failure message={t.knownFailed} t={t} onRetry={onRetry} /> : null}
      {ids.length ? <Faces ids={ids} locale={locale} t={t} label={t.known} /> : null}
    </Section>
  );
}

function dayLabel(day: string, locale: PublicLocale): string {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

/** What the account keeps: favorites and the pandas seen in person. */
function Kept({ status, favoriteIds, seen, onRetry, locale, t }: {
  status: PrivateReadStatus;
  favoriteIds: string[];
  seen: Array<{ pandaId: string; seenOn?: string | null }>;
  onRetry: () => void;
  locale: PublicLocale;
  t: Copy;
}) {
  if (status === "loading") return <Section id="favorites" title={t.favorites}><p role="status">{t.reading}</p></Section>;
  if (status === "signed-out") {
    return (
      <Section
        id="favorites"
        title={t.favorites}
        lead={t.signedOut}
        action={<Link href={signInHref(`/${locale}/me`) as Route} className={page.solid}>{t.signIn}</Link>}
      />
    );
  }
  if (status !== "ready") {
    return <Section id="favorites" title={t.favorites}><Failure message={t.unavailable} t={t} onRetry={onRetry} /></Section>;
  }
  const met = [...seen].sort((left, right) => (right.seenOn ?? "").localeCompare(left.seenOn ?? ""));
  const metOn = new Map(met.map((item) => [item.pandaId, item.seenOn]));
  return (
    <>
      <Section id="favorites" title={t.favorites} lead={favoriteIds.length ? t.favoritesOrder : t.favoritesNone}>
        {favoriteIds.length ? <Faces ids={favoriteIds} locale={locale} t={t} label={t.favorites} byBirthday /> : null}
      </Section>
      <Section
        id="seen"
        title={t.seen}
        lead={met.length ? null : t.seenNone}
        action={<Link href={`/${locale}/me/memories` as Route} className={page.quiet}>{t.seenAll}</Link>}
      >
        {met.length ? (
          <Faces
            ids={met.map((item) => item.pandaId)}
            locale={locale}
            t={t}
            label={t.seen}
            note={(pandaId) => {
              const day = metOn.get(pandaId);
              return day ? dayLabel(day, locale) : null;
            }}
          />
        ) : null}
      </Section>
    </>
  );
}

function Recent({ locale, t }: { locale: PublicLocale; t: Copy }) {
  const ids = useRecentPandas();
  const [cleared, setCleared] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  if (!ids.length && !cleared) return null;
  return (
    <Section
      id="recent"
      title={t.recent}
      headingRef={heading}
      action={ids.length ? (
        <button
          type="button"
          className={page.quiet}
          onClick={() => {
            clearRecentPandas();
            setCleared(true);
            heading.current?.focus();
          }}
        >
          {t.clear}
        </button>
      ) : null}
    >
      {ids.length ? <Faces ids={ids} locale={locale} t={t} label={t.recent} /> : <p role="status">{t.cleared}</p>}
    </Section>
  );
}

function Wanted({ locale, t }: { locale: PublicLocale; t: Copy }) {
  const places = useWantedPlaces();
  if (!places.length) return null;
  return (
    <Section id="wanted" title={t.wanted} lead={t.wantedLead}>
      <ul className={styles.places}>
        {places.map((place) => (
          <li key={place.slug}><Link href={`/${locale}/places/${place.slug}` as Route}><PandaIcon name="pin" />{locale === "zh" ? place.nameZh : place.nameEn}</Link></li>
        ))}
      </ul>
    </Section>
  );
}

export function MePage({ locale, links }: { locale: PublicLocale; links: Array<{ href: string; label: string }> }) {
  const t = copy[locale];
  const engagement = isEngagementUiEnabled();
  const session = useFanSession(engagement);
  const enabled = engagement && session.status === "ready";
  const favorites = useQuery({ ...favoritesQueryOptions, enabled });
  const seen = useQuery({ ...seenPandasQueryOptions, enabled });
  const attempts = useQuery({ ...gameAttemptsQueryOptions, enabled });
  const retry = (...reads: Array<{ isError: boolean; refetch: () => unknown }>) => () => {
    if (session.status !== "ready") return session.refetch();
    for (const read of reads) if (read.isError) void read.refetch();
  };

  return (
    <div className={`${page.page} ${styles.page}`}>
      <Mine locale={locale} t={t} />
      <Known
        status={engagement ? privateReadStatus(session.status, attempts) : "signed-out"}
        named={attempts.data?.filter((attempt) => attempt.correct).map((attempt) => attempt.selectedPandaId) ?? []}
        onRetry={retry(attempts)}
        locale={locale}
        t={t}
      />
      {engagement ? (
        <Kept
          status={privateReadStatus(session.status, favorites, seen)}
          favoriteIds={favorites.data?.map((item) => item.pandaId) ?? []}
          seen={seen.data ?? []}
          onRetry={retry(favorites, seen)}
          locale={locale}
          t={t}
        />
      ) : null}
      <Wanted locale={locale} t={t} />
      <Recent locale={locale} t={t} />
      <nav className={styles.links} aria-label={t.links}>
        {links.map((link) => <Link key={link.href} href={link.href as Route} className={page.quiet}>{link.label}</Link>)}
      </nav>
    </div>
  );
}
