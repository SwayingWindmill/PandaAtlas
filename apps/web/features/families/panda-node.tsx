import type { CSSProperties, MouseEvent } from "react";

import { PandaFace } from "@/components/ui/panda-face";
import { cn } from "@/lib/utils";

import styles from "./family-page.module.css";
import type { FamilyPanda } from "./family-panda";

const HAN = /[\u3400-\u9fff]/u;

/** A Chinese name keeps its language on the English page. */
export const nameLang = (name: string) => (HAN.test(name) ? "zh-CN" : undefined);

/** Grey for a panda that has died. In colour only where the words beside it say so. */
export function Face({ panda, lazy = false, inColour = false }: { panda: FamilyPanda; lazy?: boolean; inColour?: boolean }) {
  return (
    <PandaFace
      key={panda.photo}
      src={panda.photo}
      focus={panda.focus}
      lazy={lazy}
      className={cn(styles.face, panda.photo ? panda.gone && !inColour && styles.gone : styles.noFace)}
    />
  );
}

/** A round photo with a name and what this panda is to the one it is drawn with. */
export function PandaNode({ panda, note, spoken, unsure = false, href, onOpen, size, spot, variant, moves = false }: {
  panda: FamilyPanda;
  note: string;
  /** What the drawing shows without words. */
  spoken?: string;
  /** Not confirmed yet: a dotted ring around the photo. */
  unsure?: boolean;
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
      data-unsure={unsure ? "" : undefined}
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
