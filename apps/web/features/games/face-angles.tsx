"use client";

import { type FacePanda, type FacePhoto, headIn, photoId, photosOf } from "@zhipanda/my-panda/questions";
import type { Route } from "next";
import Link from "next/link";
import type { RefObject } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { creditIn } from "@/features/portraits/heroes";
import type { PublicLocale } from "@/lib/locales";

import type { FaceCopy } from "./face-copy";
import { Laid, Outline, Patches, type Size, useSize } from "./face-photo";
import styles from "./face-angles.module.css";

function cellIn({ width }: Size, count: number): Size {
  const across = width < 640 ? Math.min(count, 2) : Math.max(3, Math.min(5, count));
  // One alone fills a narrow screen from side to side.
  return { width: width / across, height: across === 1 ? width : (width / across) * 1.36 };
}

/** One panda from every side there is a photo of, those it was not recognised from yet in the dark. */
export function FaceAngles({ panda, seen, locale, t, headingRef }: { panda: FacePanda; seen: ReadonlySet<string>; locale: PublicLocale; t: FaceCopy; headingRef: RefObject<HTMLHeadingElement | null> }) {
  const [list, size] = useSize();
  const isFound = (photo: FacePhoto) => seen.has(photoId(panda, photo));
  const photos = [...photosOf(panda)].sort((a, b) => Number(isFound(b)) - Number(isFound(a)));
  const cell = size && cellIn(size, photos.length);
  return (
    <section className={styles.angles} aria-labelledby="faces-title">
      <header>
        <a href="#wall" className={styles.back} aria-label={t.toWall} title={t.toWall}><PandaIcon name="cross" /></a>
        <h1 ref={headingRef} id="faces-title" tabIndex={-1}>{panda.name}</h1>
        <p>{photos.length > 1 ? t.angles(photos.filter(isFound).length, photos.length) : t.oneAngle}</p>
      </header>
      <ul ref={list as RefObject<HTMLUListElement>}>
        {cell ? photos.map((photo) => {
          const rect = headIn(photo, cell.width, cell.height);
          return (
            <li key={photoId(panda, photo)} style={{ ...cell }}>
              {isFound(photo) ? (
                <>
                  <Laid slug={panda.slug} photo={photo} rect={rect} />
                  <Outline photo={photo} rect={rect} wait={300} />
                  <span className="sr-only">{t.angleFound}</span>
                  <small>{t.credit(creditIn(photo.by, locale))}</small>
                </>
              ) : <>{photo.eyes ? <Patches photo={photo} /> : <b aria-hidden="true">?</b>}<span className="sr-only">{t.angleOpen}</span></>}
            </li>
          );
        }) : null}
      </ul>
      <div className={styles.actions}>
        <a href="#play" className={page.primary}>{t.goOn}</a>
        <Link href={`/${locale}/pandas/${panda.slug}` as Route}>{t.itsStory}</Link>
      </div>
    </section>
  );
}
