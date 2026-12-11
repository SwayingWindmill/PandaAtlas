"use client";

/* eslint-disable @next/next/no-img-element -- licensed panda covers are served from the public media origin. */

import type { Route } from "next";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PandaMapCluster } from "@/features/map/panda-map-view-model";
import { WORLD_CHINA_SHARE, WORLD_HEIGHT, WORLD_LAND_PATH, WORLD_WIDTH } from "@zhipanda/world-map";
import type { PublicLocale } from "@/lib/locales";

import styles from "./panda-map-page.module.css";

export interface MapCover {
  src: string;
  alt: string;
}

interface PandaWorldMapProps {
  locale: PublicLocale;
  clusters: PandaMapCluster[];
  covers: Record<string, MapCover>;
}

const copy = {
  zh: {
    label: "大熊猫所在地世界地图",
    stageLabel: "可左右移动的世界地图",
    panControls: "地图移动控制",
    panLeft: "向左移动",
    centerChina: "回到中国",
    panRight: "向右移动",
    close: "关闭",
    open: "去看看",
    pandas: (count: number) => (count ? `${count} 只熊猫` : "现在没有熊猫"),
    places: (count: number) => `${count} 个地方`,
  },
  en: {
    label: "World map of where giant pandas live",
    stageLabel: "Pannable world map",
    panControls: "Map pan controls",
    panLeft: "Pan left",
    centerChina: "Center on China",
    panRight: "Pan right",
    close: "Close",
    open: "Take a look",
    pandas: (count: number) => (count ? `${count} ${count === 1 ? "panda" : "pandas"}` : "No pandas right now"),
    places: (count: number) => `${count} places`,
  },
} as const;

/** The smallest tap target, so even an empty place's small dot is easy to hit. */
const MIN_TARGET = 28;
const EDGE_TOLERANCE = 1;

function dotSize(count: number): number {
  return count ? Math.min(44, 18 + Math.sqrt(count) * 5) : 12;
}

function preferredScrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

function chinaCenterOffset(stage: HTMLDivElement): number {
  const maxScrollLeft = Math.max(0, stage.scrollWidth - stage.clientWidth);
  return Math.max(0, Math.min(maxScrollLeft, stage.scrollWidth * WORLD_CHINA_SHARE - stage.clientWidth / 2));
}

export function PandaWorldMap({ locale, clusters, covers }: PandaWorldMapProps) {
  const t = copy[locale];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panState, setPanState] = useState({ canPan: false, canPanLeft: false, canPanRight: false });
  const selected = clusters.find((cluster) => cluster.id === selectedId) ?? null;
  const stageRef = useRef<HTMLDivElement>(null);

  const syncPanState = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const maxScrollLeft = Math.max(0, stage.scrollWidth - stage.clientWidth);
    const canPan = maxScrollLeft > EDGE_TOLERANCE;
    const canPanLeft = canPan && stage.scrollLeft > EDGE_TOLERANCE;
    const canPanRight = canPan && stage.scrollLeft < maxScrollLeft - EDGE_TOLERANCE;
    setPanState((previous) => (
      previous.canPan === canPan
      && previous.canPanLeft === canPanLeft
      && previous.canPanRight === canPanRight
        ? previous
        : { canPan, canPanLeft, canPanRight }
    ));
  }, []);

  const panByStep = useCallback((direction: -1 | 1) => {
    const stage = stageRef.current;
    if (!stage || stage.scrollWidth <= stage.clientWidth) return;
    const step = Math.max(120, Math.round(stage.clientWidth * 0.6));
    stage.scrollBy({ left: direction * step, behavior: preferredScrollBehavior() });
    syncPanState();
  }, [syncPanState]);

  const centerOnChina = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || stage.scrollWidth <= stage.clientWidth) return;
    stage.scrollTo({ left: chinaCenterOffset(stage), behavior: preferredScrollBehavior() });
    syncPanState();
  }, [syncPanState]);

  const handleStageKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const stage = stageRef.current;
    if (!stage || stage.scrollWidth <= stage.clientWidth) return;
    event.preventDefault();
    panByStep(event.key === "ArrowLeft" ? -1 : 1);
  }, [panByStep]);

  // On a phone the map is wider than the screen and scrolls sideways; start on China, where most pandas live.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (stage.scrollWidth > stage.clientWidth) {
      stage.scrollLeft = chinaCenterOffset(stage);
    }

    const onScroll = () => syncPanState();
    stage.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onScroll) : null;
    observer?.observe(stage);
    if (stage.firstElementChild) observer?.observe(stage.firstElementChild);

    const frame = window.requestAnimationFrame(onScroll);
    return () => {
      window.cancelAnimationFrame(frame);
      stage.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      observer?.disconnect();
    };
  }, [syncPanState]);

  useEffect(() => {
    if (!selected) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selected]);

  return (
    <section className={styles.map} aria-label={t.label} data-testid="panda-world-map">
      <div
        ref={stageRef}
        className={styles.stage}
        tabIndex={0}
        role="region"
        aria-label={t.stageLabel}
        onKeyDown={handleStageKeyDown}
        data-testid="panda-world-map-stage"
      >
        <div className={styles.canvas}>
          <svg viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`} aria-hidden="true" focusable="false">
            <path className={styles.land} d={WORLD_LAND_PATH} />
          </svg>
          {clusters.map((cluster) => {
            const size = dotSize(cluster.residentCount);
            const single = cluster.items.length === 1 ? cluster.items[0] : null;
            const comma = locale === "zh" ? "，" : ", ";
            const list = locale === "zh" ? "、" : ", ";
            const label = single
              ? `${single.name}${comma}${t.pandas(single.residentCount)}`
              : `${cluster.items.map((item) => item.name).join(list)}${comma}${t.places(cluster.items.length)}`;
            return (
              <a
                key={cluster.id}
                href={single ? single.href : "#map-places"}
                className={styles.dot}
                data-empty={cluster.residentCount ? "false" : "true"}
                data-selected={cluster.id === selectedId ? "true" : "false"}
                style={{ left: `${cluster.left}%`, top: `${cluster.top}%`, width: Math.max(size, MIN_TARGET), height: Math.max(size, MIN_TARGET) }}
                aria-label={label}
                aria-expanded={cluster.id === selectedId}
                onClick={(event) => {
                  event.preventDefault();
                  setSelectedId(cluster.id === selectedId ? null : cluster.id);
                }}
              >
                <span className={styles.dotMark} style={{ width: size, height: size }} aria-hidden="true">
                  {cluster.residentCount > 1 && size >= 24 ? cluster.residentCount : null}
                </span>
              </a>
            );
          })}
        </div>
      </div>
      {panState.canPan ? (
        <div className={styles.panControls} role="group" aria-label={t.panControls} data-testid="panda-world-map-pan-controls">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!panState.canPanLeft}
            onClick={() => panByStep(-1)}
          >
            <ChevronLeft aria-hidden="true" />
            {t.panLeft}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={centerOnChina}
          >
            {t.centerChina}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!panState.canPanRight}
            onClick={() => panByStep(1)}
          >
            {t.panRight}
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      ) : null}
      {selected ? (
        <div
          className={styles.popover}
          data-below={selected.top < 55 ? "true" : "false"}
          style={{
            left: `clamp(0.75rem, calc(${selected.left}% - 9rem), calc(100% - 18.75rem))`,
            top: selected.top < 55 ? `calc(${selected.top}% + 1.75rem)` : undefined,
            bottom: selected.top < 55 ? undefined : `calc(${100 - selected.top}% + 1.75rem)`,
          }}
          role="dialog"
          aria-label={selected.items.map((item) => item.name).join(locale === "zh" ? "、" : ", ")}
        >
          <button type="button" className={styles.close} onClick={() => setSelectedId(null)} aria-label={t.close}>
            <X aria-hidden="true" size={16} />
          </button>
          <ul>
            {selected.items.map((item) => {
              const cover = item.coverPandaId ? covers[item.coverPandaId] : undefined;
              return (
                <li key={item.id}>
                  <Link href={item.href as Route} className={styles.popoverItem}>
                    {cover && selected.items.length === 1 ? <img src={cover.src} alt={cover.alt} decoding="async" /> : null}
                    <span>
                      <strong>{item.name}</strong>
                      <span className={styles.meta}>
                        {item.overseas && item.where ? <span>{item.where}</span> : null}
                        <span>{t.pandas(item.residentCount)}</span>
                      </span>
                      {item.residentNames ? <span className={styles.meta}>{item.residentNames}</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
