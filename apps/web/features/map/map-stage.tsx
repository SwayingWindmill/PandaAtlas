"use client";

import type { Route } from "next";
import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PublicLocale } from "@/lib/locales";
import { useNow } from "@/lib/my-panda/my-panda-store";
import { cn } from "@/lib/utils";
import { isDark, likelyActivity, localTime, sunAt, sunHeight } from "@zhipanda/my-panda";
import { frameMap, spreadMarks, toEarth, toScreen, type Box, type EarthPoint } from "@zhipanda/world-map";

import { mapCopy, type MapCopy } from "./map-copy";
import styles from "./map-page.module.css";
import { MapRelief } from "./map-relief";
import type { MapFace, MapHome, PandaMapData } from "./panda-map";

type View = "world" | "china" | "moves";

/** On a narrower screen the words, the map and the card stand under each other. */
const STACKED = 1100;
const BEIJING = "Asia/Shanghai";
const HOUR = 3_600_000;
const CHINA: EarthPoint = { latitude: 33, longitude: 104 };
/** Spots under the heading. When all of them are in the sun, its words turn black. */
const HEADING_SPOTS = [[60, 60], [300, 60], [540, 60], [60, 250], [300, 250], [540, 250]] as const;

interface Mark {
  key: string;
  anchorX: number;
  anchorY: number;
  radius: number;
  position: EarthPoint;
  faces: MapFace[];
  word: string;
  label: string;
  count: number;
  pressed: boolean | null;
  open: () => void;
}

const sum = (homes: readonly MapHome[]) => homes.reduce((total, home) => total + home.count, 0);

export function MapStage({ locale, data }: { locale: PublicLocale; data: PandaMapData }) {
  const t = mapCopy[locale];
  const { homes, moves } = data;
  const root = useRef<HTMLElement>(null);
  const pan = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>("world");
  const [chosen, setChosen] = useState<string | null>(null);
  const [moveAt, setMoveAt] = useState(0);
  const [hours, setHours] = useState(0);
  const [size, setSize] = useState<{ width: number; height: number; stacked: boolean } | null>(null);
  const [busy, setBusy] = useState<readonly Box[]>([]);

  const minute = useNow()?.getTime() ?? null;
  const now = useMemo(() => (minute === null ? null : new Date(minute + hours * HOUR)), [minute, hours]);
  const mapName = view === "china" ? "china" : "world";
  const home = homes.find((item) => item.slug === chosen) ?? null;
  const move = view === "moves" ? moves[moveAt] ?? null : null;

  useLayoutEffect(() => {
    const element = ground.current!;
    const measure = () => setSize((before) => {
      const next = { width: element.clientWidth, height: element.clientHeight, stacked: window.innerWidth <= STACKED };
      return before && before.width === next.width && before.height === next.height && before.stacked === next.stacked ? before : next;
    });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const stacked = size?.stacked ?? false;
  const frame = useMemo(() => (size ? frameMap(mapName, size.width, size.height, size.stacked) : null), [mapName, size]);

  // Marks keep clear of the words and the card that lie on the map. Anything drawn can change their size.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the same boxes are not set again
  useLayoutEffect(() => {
    const at = root.current!.getBoundingClientRect();
    const boxes = stacked ? [] : [head.current, card.current].flatMap((element): Box[] => {
      const box = element?.getBoundingClientRect();
      return box ? [{ left: box.left - at.left, top: box.top - at.top, right: box.right - at.left, bottom: box.bottom - at.top }].map((item) => ({
        left: Math.round(item.left), top: Math.round(item.top), right: Math.round(item.right), bottom: Math.round(item.bottom),
      })) : [];
    });
    setBusy((before) => (JSON.stringify(before) === JSON.stringify(boxes) ? before : boxes));
  });

  // A phone opens each map where its pandas are.
  useLayoutEffect(() => {
    if (stacked && pan.current) pan.current.scrollLeft = view === "china" ? 170 : 480;
  }, [stacked, view]);

  function show(next: View) {
    setView(next);
    setMoveAt(0);
    setChosen(next === "china" ? homes.find((item) => item.near)?.slug ?? null : null);
  }
  function choose(slug: string) {
    setChosen(slug);
    if (!stacked) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => card.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }));
  }
  function close() {
    root.current?.querySelector<HTMLElement>(`[data-mark="${chosen}"]`)?.focus();
    setChosen(null);
  }

  const marks = useMemo(() => {
    if (!frame) return [];
    const mark = (position: EarthPoint, radius: number) => {
      const { x, y } = toScreen(frame, position);
      return { anchorX: x, anchorY: y, radius, position };
    };
    const plain = stacked ? (mapName === "china" ? 19 : 20) : mapName === "china" ? 28 : 29;
    const items: Mark[] = view === "moves"
      ? moves.map((item, index) => ({
        // The end abroad has the room for it.
        ...mark(item.to.near && item.from ? item.from.position : item.to.position, plain + (item.pandas.length > 1 ? 12 : 0)),
        key: `move-${index}`,
        faces: item.pandas.slice(0, 2),
        word: t.moveMark(item.pandas.map((panda) => panda.name)),
        label: t.moveMark(item.pandas.map((panda) => panda.name)),
        count: 1,
        pressed: index === moveAt,
        open: () => setMoveAt(index),
      }))
      : homes.filter((item) => item.near === (view === "china")).map((item) => ({
        ...mark(item.position, plain),
        key: item.slug,
        faces: item.residents.slice(0, 1),
        word: item.mark,
        label: t.homeMark(item.name, item.count),
        count: item.count,
        pressed: item.slug === chosen,
        open: () => choose(item.slug),
      }));
    const inChina = homes.filter((item) => item.near);
    if (view === "world" && inChina.length) {
      items.push({
        ...mark(CHINA, stacked ? 44 : 62),
        key: "china",
        faces: ["he-hua-chengdu", "meng-lan", "qing-bao"]
          .flatMap((slug) => inChina.flatMap((item) => item.residents).find((face) => face.slug === slug) ?? [])
          .concat(inChina.map((item) => item.residents[0]!))
          .filter((face, index, all) => all.indexOf(face) === index)
          .slice(0, 3),
        word: t.chinaMark(inChina.length),
        label: t.openChina(inChina.length, sum(inChina)),
        count: sum(inChina),
        pressed: null,
        open: () => show("china"),
      });
    }
    return spreadMarks(items, {
      width: frame.width,
      // The clock lies along the foot of a wide map.
      bottom: frame.height - (stacked ? 18 : 104),
      // English names are longer.
      gap: mapName === "china" ? (locale === "en" ? 38 : 24) : 14,
      crowd: stacked ? 34 : 64,
      push: stacked ? 2 : 4,
      busy,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the handlers only use what is listed here
  }, [frame, view, mapName, stacked, busy, chosen, moveAt, homes, moves, locale]);

  const dark = now ? homes.filter((item) => isDark(now, item.position)) : [];
  const eating = now ? homes.filter((item) => item.timeZone && likelyActivity(localTime(now, item.timeZone)) === "eating") : [];
  const sun = now && sunAt(now);
  const lit = !stacked && frame !== null && sun !== null && HEADING_SPOTS.every(([x, y]) => sunHeight(sun, toEarth(frame, x, y)) > 1);
  const beijing = now ? localTime(now, BEIJING) : null;
  const inBox = (x: number, y: number) => busy.some((box) => x > box.left && x < box.right && y > box.top && y < box.bottom);

  return (
    <section
      ref={root}
      className={styles.stage}
      data-lit={lit ? "" : undefined}
      data-testid="panda-map"
      onKeyDown={(event) => {
        if (event.key === "Escape" && home) close();
      }}
    >
      <div ref={head} className={styles.head}>
        <h1>{t.title}</h1>
        <p>
          {move
            ? t.moved(move.on, move.pandas.map((panda) => panda.name), move.from?.name ?? null, move.to.name)
            : <>{t.summary(homes.length, sum(homes))}{locale === "en" ? " " : null}{now ? t.dark(dark.length, sum(eating), hours > 0) : null}</>}
        </p>
        <div className={styles.views} role="group" aria-label={t.viewsLabel}>
          {(["world", "china", "moves"] as const).filter((item) => item !== "moves" || moves.length).map((item) => (
            <button key={item} type="button" data-view={item} aria-pressed={item === view} onClick={() => show(item)}>{t.views[item]}</button>
          ))}
        </div>
      </div>

      {/* The arrow keys move the map on a phone, where it is wider than the screen. */}
      <div ref={pan} className={styles.pan} role="region" aria-label={t.stage} tabIndex={stacked ? 0 : undefined} data-testid="panda-map-pan">
        <div ref={ground} className={styles.ground} data-map={mapName}>
          {frame && now ? <MapRelief name={mapName} frame={frame} now={now} /> : null}
          <div className={styles.veil} />
          {frame ? (
            <svg className={styles.lines} aria-hidden="true">
              {view === "moves" ? moves.map((item, index) => {
                if (!item.from) return null;
                const from = toScreen(frame, item.from.position);
                const to = toScreen(frame, item.to.position);
                const lift = Math.min(190, Math.abs(from.x - to.x) * 0.32 + 30);
                return (
                  <path
                    key={`${item.on}-${item.pandas[0]!.slug}`}
                    data-on={index === moveAt ? "" : undefined}
                    d={`M${from.x} ${from.y}Q${(from.x + to.x) / 2} ${Math.min(from.y, to.y) - lift} ${to.x} ${to.y}`}
                  />
                );
              }) : null}
              {marks.map((mark) => (Math.hypot(mark.x - mark.anchorX, mark.y - mark.anchorY) > mark.radius * 0.7 && !inBox(mark.anchorX, mark.anchorY) ? (
                <g key={mark.key}>
                  <line x1={mark.anchorX} y1={mark.anchorY} x2={mark.x} y2={mark.y} />
                  <circle cx={mark.anchorX} cy={mark.anchorY} r="5" />
                </g>
              ) : null))}
            </svg>
          ) : null}
          {marks.map((mark) => (
            <button
              key={mark.key}
              type="button"
              className={styles.mark}
              data-mark={mark.key}
              data-night={now && isDark(now, mark.position) ? "" : undefined}
              aria-pressed={mark.pressed ?? undefined}
              onClick={() => {
                mark.open();
                // This mark is not on the map that comes next.
                if (mark.key === "china") root.current?.querySelector<HTMLElement>("[data-view='china']")?.focus({ preventScroll: true });
              }}
              style={{ left: mark.x, top: mark.y, "--size": `${mark.key === "china" ? mark.radius : (stacked ? 20 : 29) * 2}px` } as CSSProperties}
            >
              {mark.faces.map((face) => <PandaFace key={face.slug} src={face.photo} focus={face.focus} className={styles.face} />)}
              {mark.count > 1 ? <b aria-hidden="true">{mark.count}</b> : null}
              <span className="sr-only">{mark.label}</span>
              {/* Whoever says the word they see must find it in the name, and nobody should hear it twice. */}
              <span aria-hidden={mark.label.includes(mark.word) || undefined}>{mark.word}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.time}>
        <p className={styles.clock}>
          <b>{beijing ?? "\u00a0"}</b>
          <small>{hours ? t.clockLater(hours) : t.clock}</small>
        </p>
        <input
          type="range"
          min={0}
          max={24}
          step={0.5}
          value={hours}
          aria-label={t.slider}
          aria-valuetext={beijing ? t.sliderValue(beijing, hours) : undefined}
          onChange={(event) => setHours(Number(event.target.value))}
        />
        <button type="button" data-idle={hours ? undefined : ""} disabled={!hours} onClick={() => setHours(0)}>{t.backToNow}</button>
      </div>

      {home ? (
        <div ref={card} className={styles.card} role="group" aria-label={home.name} data-testid="panda-map-card">
          <HomeCard locale={locale} home={home} t={t} now={now} later={hours > 0} onClose={close} />
        </div>
      ) : null}
    </section>
  );
}

function HomeCard({ locale, home, t, now, later, onClose }: {
  locale: PublicLocale;
  home: MapHome;
  t: MapCopy;
  now: Date | null;
  later: boolean;
  onClose: () => void;
}) {
  const time = now && home.timeZone ? localTime(now, home.timeZone) : null;
  const activity = time ? likelyActivity(time) : null;
  const shown = home.count > home.residents.length ? home.residents.slice(0, -1) : home.residents;
  const { lead } = home;
  return (
    <>
      <div className={styles.photo} data-empty={lead ? undefined : ""}>
        {lead ? (
          // eslint-disable-next-line @next/next/no-img-element -- licensed panda photos are served from the public media origin.
          <img src={lead.photo} alt={lead.name} decoding="async" style={{ objectPosition: lead.focus ? `${lead.focus.x}% ${lead.focus.y}%` : undefined }} />
        ) : null}
        <div>
          <h2>{home.name}</h2>
          {lead ? <p>{t.inPhoto(lead.name)}{lead.credit ? t.credit(lead.credit) : null}</p> : null}
        </div>
        <button type="button" aria-label={t.close} onClick={onClose}><PandaIcon name="cross" /></button>
      </div>
      <div className={styles.about}>
        {time && activity ? <p><PandaIcon name={activity} /><span>{t.here(time, later)}{t.doing[activity]}</span></p> : null}
        <ul>
          {shown.map((panda) => (
            <li key={panda.slug}>
              <Link href={`/${locale}/pandas/${panda.slug}` as Route}>
                <PandaFace src={panda.photo} focus={panda.focus} className={styles.face} />
                {panda.name}
              </Link>
            </li>
          ))}
          {home.count > shown.length ? (
            <li><span className={cn(styles.face, styles.more)}>+{home.count - shown.length}</span>{t.others}</li>
          ) : null}
        </ul>
        <div>
          <Link href={`/${locale}/places/${home.slug}#institution-visit` as Route} className={page.primary}><PandaIcon name="pin" />{t.visit}</Link>
          <Link href={`/${locale}/pandas?place=${home.slug}` as Route} className={page.quiet}>{t.residents(home.count)}</Link>
        </div>
      </div>
    </>
  );
}

