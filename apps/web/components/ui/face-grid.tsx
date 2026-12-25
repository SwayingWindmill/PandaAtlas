import type { Route } from "next";
import Link from "next/link";
import type { ReactNode, Ref } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { PandaFace } from "@/components/ui/panda-face";
import type { PhotoFocus } from "@/lib/my-panda/my-panda-store";

import styles from "./face-grid.module.css";

export function FaceGrid({ children, label, testId, ref }: { children: ReactNode; label?: string; testId?: string; ref?: Ref<HTMLUListElement> }) {
  return <ul ref={ref} className={styles.grid} aria-label={label} data-testid={testId}>{children}</ul>;
}

/** One panda in the grid: its face and name, and what the page has to say about it. */
export function FaceItem({ href, name, lang, photo, focus, note, ringed = false, children }: {
  href: string;
  name: string;
  /** For a name in another language than the page. */
  lang?: string;
  photo: string | null;
  focus: PhotoFocus | null;
  note?: ReactNode;
  /** A pink ring, for a panda whose day it is. */
  ringed?: boolean;
  /** Controls and marks that belong to this panda, outside its link. */
  children?: ReactNode;
}) {
  return (
    <li data-ringed={ringed ? "" : undefined}>
      <Link href={href as Route}>
        {photo
          ? <PandaFace src={photo} focus={focus} lazy className={styles.face} />
          : <span className={`${styles.face} ${styles.noFace}`}><ZhiPandaMark className="w-3/5" /></span>}
        <b lang={lang}>{name}</b>
        {note ? <span>{note}</span> : null}
      </Link>
      {children}
    </li>
  );
}
