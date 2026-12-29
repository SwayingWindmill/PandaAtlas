/* eslint-disable @next/next/no-img-element -- the photo has to lie under its outline to the pixel. */

import { boxIn, eyePath, eyesBox, FACE_UNITS, type FacePhoto, type Rect } from "@zhipanda/my-panda/questions";
import type { CSSProperties, Ref } from "react";
import { useCallback, useState } from "react";

import styles from "./face-photo.module.css";

const MEDIA = "https://www.zhipanda.com/media/pandas/photos";
/** The large photos all have this size, with the top of the head this far down; the cut-out ends below it. */
export const LARGE = { width: 1170, crown: 690, front: 960 } as const;

/** public/heroes holds the large photos, and each panda cut out of its own once more. */
export const photoUrl = (slug: string, { file }: FacePhoto) => (file ? `${MEDIA}/${file}.webp` : `/heroes/${slug}.webp`);
/** The site answers to its name without www as well, and there only its own photos may be drawn on a picture. */
export const ownPhotoUrl = (slug: string, photo: FacePhoto) => photoUrl(slug, photo).replace("https://www.zhipanda.com", "");
export const frontUrl = (slug: string) => `/heroes/${slug}-front.webp`;

export interface Size {
  width: number;
  height: number;
}

/** How large an element is, once the browser has laid it out. */
export function useSize(): [Ref<HTMLElement>, Size | null] {
  const [size, setSize] = useState<Size | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return undefined;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/** A whole photo at `rect`, in what holds it. It glides there from where it was. */
export function Laid({ slug, photo, rect, onGone }: { slug: string; photo: FacePhoto; rect: Rect; onGone?: () => void }) {
  return <img className={styles.laid} src={photoUrl(slug, photo)} alt="" decoding="async" draggable={false} style={{ ...rect }} onError={onGone} />;
}

/** The two patches, drawn on the photo they were traced from as one looks. */
export function Outline({ photo, rect, wait = 100 }: { photo: FacePhoto; rect: Rect; wait?: number }) {
  if (!photo.eyes) return null;
  return (
    <svg className={styles.outline} viewBox={`0 0 ${FACE_UNITS} ${FACE_UNITS}`} style={{ ...boxIn(photo, rect), "--wait": `${wait}ms` } as CSSProperties} aria-hidden="true">
      <path d={eyePath(photo)} pathLength={1} />
    </svg>
  );
}

/** The two patches alone. */
export function Patches({ photo, className }: { photo: FacePhoto; className?: string }) {
  const [left, top, side] = eyesBox(photo);
  return <svg className={className} viewBox={`${left} ${top} ${side} ${side}`} fill="currentColor" aria-hidden="true"><path d={eyePath(photo)} /></svg>;
}

/** Only the head, in a small square. public/faces holds those of the large photos, cut out already. */
export function SmallHead({ slug, photo }: { slug: string; photo: FacePhoto }) {
  const [x, y, half] = photo.box;
  const share = (pixels: number) => `${(pixels / (2 * half)) * 100}%`;
  const place = photo.file ? { left: share(half - x), top: share(half - y), width: share(photo.size[0]), height: share(photo.size[1]) } : { left: 0, top: 0, width: "100%", height: "100%" };
  return <img className={styles.small} src={photo.file ? photoUrl(slug, photo) : `/faces/${slug}.webp`} alt="" loading="lazy" decoding="async" style={place} />;
}
