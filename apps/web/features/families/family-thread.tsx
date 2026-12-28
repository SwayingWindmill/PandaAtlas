"use client";

import { useRef, useState } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";

import type { FamilyCopy } from "./family-copy";
import type { FamilyTree } from "./family-tree";
import styles from "./family-page.module.css";
import { PandaPicker } from "./panda-picker";
import { PandaNode } from "./panda-node";
import { layoutThread } from "./tree-layout";
import { useWidth } from "./use-width";

const DESKTOP = 1280;
const FROM = "he-hua-chengdu";
const TO = "fu-bao";

/** Any two pandas, and who stands between them. */
export function FamilyThread({ tree, t, familyHref, onOpen }: {
  tree: FamilyTree;
  t: FamilyCopy;
  familyHref: (at: number) => string;
  onOpen: (at: number) => void;
}) {
  const [[from, to], setEnds] = useState<readonly [number, number]>(() => {
    const [first, second] = [tree.find(FROM), tree.find(TO)];
    if (first >= 0 && second >= 0) return [first, second];
    const child = Math.max(0, tree.pandas.findIndex((panda) => panda.father ?? panda.mother));
    return [child, (tree.pandas[child]!.father ?? tree.pandas[child]!.mother)?.at ?? child];
  });
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const steps = tree.way(from, to);
  const name = (at: number) => tree.pandas[at]!.name;
  const between = steps ? steps.length - 2 : 0;
  const heading = !steps ? t.apart(name(from), name(to))
    : from === to ? t.same(name(from))
      : between === 0 ? t.direct(name(from), name(to), t.nodes[steps[1]!.word!])
        : t.between(name(from), name(to), between);
  const layout = steps ? layoutThread(steps.length, width ?? DESKTOP) : null;

  function random() {
    const pictured = tree.pandas.flatMap((panda, at) => (panda.photo ? [at] : []));
    const pick = (list: readonly number[]) => list[Math.floor(Math.random() * list.length)]!;
    const first = pick(pictured.length ? pictured : tree.pandas.map((_, at) => at));
    const reached = pictured.filter((at) => at !== first && tree.way(first, at));
    if (reached.length) setEnds([first, pick(reached)]);
  }

  return (
    <section className={styles.section} aria-labelledby="family-way-title">
      <h2 id="family-way-title" aria-live="polite">{heading}</h2>
      <p className={styles.lede}>{steps ? t.way : t.noWay}</p>
      <div className={styles.pair}>
        <PandaPicker tree={tree} t={t} label={t.first} chosen={from} onPick={(at) => setEnds([at, to])} />
        <b>{t.to}</b>
        <PandaPicker tree={tree} t={t} label={t.second} chosen={to} onPick={(at) => setEnds([from, at])} />
        <button type="button" className={page.primary} onClick={random}><PandaIcon name="again" />{t.random}</button>
      </div>
      <div ref={box} className={styles.thread} data-measured={width === null ? undefined : ""} data-testid="family-thread">
        {steps && layout ? (
          <div style={{ height: layout.height }}>
            <svg aria-hidden="true">
              {layout.lines.map((path, index) => <path key={path} d={path} data-unsure={steps[index + 1]!.sure ? undefined : ""} />)}
            </svg>
            {steps.map((step, index) => {
              const { x, y, radius } = layout.points[index]!;
              return (
                <PandaNode
                  key={tree.pandas[step.at]!.slug}
                  panda={tree.pandas[step.at]!}
                  note={step.word ? t.step(name(steps[index - 1]!.at), t.nodes[step.word]) : t.start}
                  spoken={step.sure ? undefined : t.unsure}
                  href={familyHref(step.at)}
                  onOpen={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    onOpen(step.at);
                  }}
                  size={radius * 2}
                  spot={{ x, y }}
                  variant={index === 0 || index === steps.length - 1 ? "end" : undefined}
                />
              );
            })}
          </div>
        ) : null}
      </div>
      {steps?.some((step) => !step.sure) ? <p className={styles.note}>{t.dashed}</p> : null}
    </section>
  );
}
