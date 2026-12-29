/* eslint-disable @next/next/no-img-element -- the two layers have to be the same size to the pixel. */

import type { CSSProperties, ReactNode } from "react";

import type { PhotoFocus } from "@zhipanda/my-panda";

import styles from "./panda-hero.module.css";

export type HeroPicture =
  /** public/heroes holds the photo and the panda cut out of it. */
  | { kind: "cutout"; slug: string; ground: string }
  | { kind: "photo"; src: string; focus: PhotoFocus | null; ground: string };

/** How wide a word is, in letters as high as they are wide. */
export function widthOf(word: string): number {
  return [...word].reduce((sum, letter) => sum + (/[\u3400-\u9fff]/u.test(letter) ? 1 : 0.62), 0);
}

/** The first screen of a page. `children` is what is said over the photo; its first line goes in a `heroStyles.lead`. */
export function PandaHero({ picture, word, heading, credit, tall = false, children }: {
  picture: HeroPicture | null;
  word: string;
  /** What the page is called, when the big word is something else. */
  heading?: string;
  credit?: ReactNode;
  /** Leaves more room under the word, for a list. */
  tall?: boolean;
  children: ReactNode;
}) {
  const Word = heading ? "p" : "h1";
  const at = picture?.kind === "photo" && picture.focus ? `${picture.focus.x}% ${picture.focus.y}%` : undefined;
  return (
    <section
      className={styles.hero}
      data-tall={tall ? "" : undefined}
      data-empty={picture ? undefined : ""}
      style={{ "--ground": picture?.ground ?? "#000", "--em": Math.max(widthOf(word), 2.5) } as CSSProperties}
    >
      {picture?.kind === "cutout" ? <div className={styles.photo} aria-hidden="true"><img src={`/heroes/${picture.slug}.webp`} alt="" fetchPriority="high" /></div> : null}
      {picture?.kind === "photo" ? <div className={styles.plain} aria-hidden="true"><img src={picture.src} alt="" fetchPriority="high" style={{ objectPosition: at }} /></div> : null}
      {heading ? <h1 className="sr-only">{heading}</h1> : null}
      <Word className={styles.word}>{word}</Word>
      {picture?.kind === "cutout" ? <div className={`${styles.photo} ${styles.front}`} aria-hidden="true"><img src={`/heroes/${picture.slug}-front.webp`} alt="" /></div> : null}
      <div className={styles.text}>{children}</div>
      {picture && credit ? <p className={styles.credit}>{credit}</p> : null}
    </section>
  );
}

export { styles as heroStyles };
