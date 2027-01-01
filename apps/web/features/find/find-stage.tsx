/* eslint-disable @next/next/no-img-element -- published panda photos are served from the public media origin. */

import type { PhotoFocus } from "@zhipanda/my-panda";
import type { Route } from "next";
import Link from "next/link";
import { useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";

import { PandaFace } from "@/components/ui/panda-face";
import { widthOf } from "@/components/ui/panda-hero";
import { PandaIcon } from "@/components/ui/panda-icon";

import type { FindPanda } from "./find-index";
import styles from "./find.module.css";

export interface Shot {
  id: string;
  /** The panda in the picture. */
  panda: FindPanda;
  /** What the picture is about: the panda, or the place it lives at. */
  word: string;
  href: string;
  action: string;
  credit: string | null;
  text: ReactNode;
}

const cropVars = (name: string, { x, y, zoom }: PhotoFocus) => ({ [`--${name}-at`]: `${x}% ${y}%`, [`--${name}-zoom`]: zoom });

function Picture({ panda, word }: { panda: FindPanda; word: string }) {
  if (panda.cutout) {
    return (
      <div className={styles.hero} aria-hidden="true">
        <img src={`/heroes/${panda.slug}.webp`} alt="" />
        <p className={styles.behind}>{word}</p>
        <img src={`/heroes/${panda.slug}-front.webp`} alt="" />
      </div>
    );
  }
  if (panda.large) {
    return (
      <div className={styles.plain} aria-hidden="true">
        {panda.face ? <img src={panda.face} alt="" className={styles.blur} /> : null}
        <img src={panda.photo!} alt="" style={{ ...cropVars("tall", panda.large.tall), ...cropVars("wide", panda.large.wide) } as CSSProperties} />
      </div>
    );
  }
  // The small face stands there until the photo has arrived.
  return <div className={styles.round} style={panda.face ? { backgroundImage: `url(${panda.face})` } : undefined}><PandaFace src={panda.photo} focus={panda.focus} className="size-full" /></div>;
}

/** The large picture of the panda or place that is chosen in the list. */
export function FindStage({ shot, onLeave }: { shot: Shot; onLeave: (event: MouseEvent) => void }) {
  // The picture before stays underneath while the new one comes in.
  const [shown, setShown] = useState([shot]);
  const last = shown.at(-1)!;
  if (last.id !== shot.id) setShown([last, shot]);
  const layers = last.id === shot.id ? [...shown.slice(0, -1), shot] : [last, shot];
  return (
    <div className={styles.stage}>
      {layers.map((layer) => {
        const top = layer.id === shot.id;
        return (
          <div
            key={layer.id}
            className={styles.shot}
            aria-hidden={top ? undefined : true}
            inert={!top}
            style={{ "--ground": layer.panda.ground ?? "#33383a", "--size": Math.min(39, 94 / widthOf(layer.word)) } as CSSProperties}
          >
            <Picture panda={layer.panda} word={layer.word} />
            <div className={styles.dim} />
            <div className={styles.words}>
              <h2 className={layer.panda.cutout ? "sr-only" : undefined}>{layer.word}</h2>
              {layer.text}
              <Link href={layer.href as Route} className={styles.visit} onClick={onLeave}>{layer.action}<PandaIcon name="go" /></Link>
              {layer.credit ? <p className={styles.credit}>{layer.credit}</p> : null}
            </div>
            {/* On a phone the whole picture is the way in. */}
            <Link href={layer.href as Route} className={styles.whole} aria-label={layer.action} onClick={onLeave}><span><PandaIcon name="go" /></span></Link>
          </div>
        );
      })}
    </div>
  );
}
