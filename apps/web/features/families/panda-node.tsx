import type { CSSProperties, MouseEvent } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { PandaFace } from "@/components/ui/panda-face";
import { cn } from "@/lib/utils";

import styles from "./family-page.module.css";
import type { FamilyPanda } from "./family-tree";

const HAN = /[\u3400-\u9fff]/u;

/** A Chinese name keeps its language on the English page. */
export const nameLang = (name: string) => (HAN.test(name) ? "zh-CN" : undefined);

export function Face({ panda, lazy = false }: { panda: FamilyPanda; lazy?: boolean }) {
  return panda.photo
    ? <PandaFace key={panda.photo} src={panda.photo} focus={panda.focus} lazy={lazy} className={cn(styles.face, panda.gone && styles.gone)} />
    : <span className={cn(styles.face, styles.noFace)} aria-hidden="true"><ZhiPandaMark className="w-3/5" /></span>;
}

/** A round photo with a name and what this panda is to the one it is drawn with. */
export function PandaNode({ panda, note, spoken, href, onOpen, size, spot, variant, moves = false }: {
  panda: FamilyPanda;
  note: string;
  /** What the drawing shows without words. */
  spoken?: string;
  href: string;
  onOpen?: (event: MouseEvent<HTMLAnchorElement>) => void;
  size?: number;
  spot?: { x: number; y: number };
  variant?: "middle" | "end";
  /** Lets the photo move to its new place when the drawing changes. */
  moves?: boolean;
}) {
  return (
    <a
      href={href}
      onClick={onOpen}
      className={cn(styles.node, spot && styles.placed)}
      data-variant={variant}
      style={{
        "--size": size ? `${size}px` : undefined,
        viewTransitionName: moves ? `panda-${panda.slug}` : undefined,
        ...(spot ? { left: `calc(50% + ${spot.x}px)`, top: spot.y - (size ?? 0) / 2 } : {}),
      } as CSSProperties}
    >
      <Face panda={panda} lazy />
      <b lang={nameLang(panda.name)}>{panda.name}</b>
      <small>{note}</small>
      {spoken ? <span className="sr-only">{spoken}</span> : null}
    </a>
  );
}
