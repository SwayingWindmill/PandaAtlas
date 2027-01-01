import { type FacePanda, faceWall, photosOf } from "@zhipanda/my-panda/questions";
import { type RefObject, useEffect } from "react";

import page from "@/components/ui/full-page.module.css";

import type { FaceCopy } from "./face-copy";
import { Patches, SmallHead } from "./face-photo";
import styles from "./face-wall.module.css";

/** Everyone who can be asked about, side by side without a gap. Of whoever is not known yet there is nothing to be seen but the eye patches. */
export function FaceWall({ pandas, known, t, headingRef, onShown }: {
  pandas: readonly FacePanda[];
  /** The last one found first. Null until the browser has said who they are. */
  known: readonly FacePanda[] | null;
  t: FaceCopy;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onShown?: () => void;
}) {
  useEffect(() => onShown?.(), [onShown]);
  const unknown = pandas.filter((panda) => !known?.includes(panda));
  return (
    <section className={styles.wall} aria-labelledby="faces-title">
      <header>
        <div>
          <h1 ref={headingRef} id="faces-title" tabIndex={-1} aria-label={known ? t.wallOf(known.length, pandas.length) : undefined}>
            {known ? <>{t.wall} {known.length}{"\u00a0"}<span>/{"\u00a0"}{pandas.length}</span></> : t.title}
          </h1>
          <p>{pandas.length === 0 ? t.empty : unknown.length ? t.wallLead : t.wallAll}</p>
          <noscript><p>{t.noScript}</p></noscript>
        </div>
      </header>
      {known && pandas.length ? <div className={styles.play}><a href="#play" className={page.primary}>{t.play}</a></div> : null}
      <ul>
        {faceWall(known ?? [], unknown).map(({ panda, lit }) => {
          const photos = photosOf(panda);
          const traced = photos.find(({ eyes }) => eyes);
          return lit
            ? <li key={panda.id}><a href={`#${panda.slug}`} aria-label={t.known(panda.name)}><SmallHead slug={panda.slug} photo={photos[0]!} /><span>{panda.name}</span></a></li>
            : <li key={panda.id} aria-hidden="true">{traced ? <Patches photo={traced} /> : <b>?</b>}</li>;
        })}
      </ul>
      {known && unknown.length ? <p className="sr-only">{t.unknown(unknown.length)}</p> : null}
    </section>
  );
}
