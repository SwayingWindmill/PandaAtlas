"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRef, type CSSProperties } from "react";

import type { PublicLocale } from "@/lib/locales";

import type { FamilyCopy } from "./family-copy";
import type { Family, FamilyTree, Kin } from "./family-tree";
import styles from "./family-page.module.css";
import { PandaPicker } from "./panda-picker";
import { Face, PandaNode, nameLang } from "./panda-node";
import { layoutTree, type NodeWord } from "./tree-layout";
import { useWidth } from "./use-width";

/** The width the server draws for, until the browser says how wide the page is. */
const DESKTOP = 1280;
const LIST_PHOTO = 68;
const QUICK = ["he-hua-chengdu", "fu-bao", "xiang-xiang", "eimei-shirahama", "qing-bao", "meng-lan"];
/** Half-siblings a fan is most likely to know, best known first. */
const WELL_KNOWN = ["meng-lan", "he-hua-chengdu", "fu-bao", "xiang-xiang", "xi-lun", "rui-bao"];

function sentence(tree: FamilyTree, at: number, family: Family, t: FamilyCopy): string {
  const name = (index: number) => tree.pandas[index]!.name;
  const parts: string[] = [];
  const parents = [
    family.father && t.father(name(family.father.at), family.father.sure),
    family.mother && t.mother(name(family.mother.at), family.mother.sure),
  ].filter((part) => part !== null);
  if (parents.length) parts.push(parents.join(t.comma));
  const twins = family.full.filter((kin) => tree.siblingWord(at, kin.at).startsWith("twin"));
  if (twins.length) parts.push(t.twins(twins.map((kin) => name(kin.at)), t.nodes[tree.siblingWord(at, twins[0]!.at)]));
  const half = [...family.sameFather, ...family.sameMother].filter((kin) => kin.sure);
  const known = WELL_KNOWN.map((slug) => half.find((kin) => tree.pandas[kin.at]!.slug === slug)).find(Boolean) ?? half[0];
  if (known) parts.push(family.sameFather.includes(known) ? t.sameFatherAs(name(known.at)) : t.sameMotherAs(name(known.at)));
  if (family.children.length) parts.push(t.children(family.children.length));
  return `${parts.join(t.stop)}${t.stop}`.trim();
}

export function FamilyStage({ locale, tree, t, at, familyHref, onOpen }: {
  locale: PublicLocale;
  tree: FamilyTree;
  t: FamilyCopy;
  at: number;
  familyHref: (at: number) => string;
  onOpen: (at: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const panda = tree.pandas[at]!;
  const family = tree.familyOf(at);
  const layout = layoutTree(tree, at, family, width ?? DESKTOP);
  const [title, titleEnd] = t.title(panda.name);
  const shown = [family.father, family.mother, ...family.grandparents, ...family.full, ...family.sameFather, ...family.sameMother, ...family.children]
    .filter((kin) => kin !== null);

  const node = (kin: Kin, word: NodeWord, place: { size: number; spot?: { x: number; y: number } }) => {
    const other = tree.pandas[kin.at]!;
    return (
      <PandaNode
        key={other.slug}
        panda={other}
        note={t.nodes[word]}
        spoken={[kin.sure ? null : t.unsure, other.gone ? t.gone : null].filter(Boolean).join(t.comma)}
        href={familyHref(kin.at)}
        onOpen={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          onOpen(kin.at);
        }}
        moves
        {...place}
      />
    );
  };
  const list = (heading: string, kin: readonly Kin[], word: (other: number) => NodeWord) => (kin.length ? (
    <section className={styles.group}>
      <h2>{heading}</h2>
      <ul>{kin.map((item) => <li key={item.at} data-unsure={item.sure ? undefined : ""}>{node(item, word(item.at), { size: LIST_PHOTO })}</li>)}</ul>
    </section>
  ) : null);
  const sibling = (other: number) => tree.siblingWord(at, other);

  return (
    <section className={styles.stage} style={panda.ground ? { "--ground": panda.ground } as CSSProperties : undefined} aria-labelledby="family-title">
      <div className={styles.top}>
        <div>
          <h1 id="family-title"><span lang={nameLang(panda.name)}>{title}</span><span className={styles.whole}>{titleEnd}</span></h1>
          <p className={styles.sentence} aria-live="polite">{sentence(tree, at, family, t)}</p>
          <Link href={`/${locale}/pandas/${panda.slug}` as Route} className={styles.profile}>{t.profile(panda.name)}</Link>
        </div>
        <div>
          <PandaPicker tree={tree} t={t} label={t.find} onPick={onOpen} />
          <ul className={styles.quick} aria-label={t.quick}>
            {QUICK.map((slug) => tree.find(slug)).filter((index) => index >= 0).map((index) => (
              <li key={index}>
                <button type="button" aria-label={t.familyOf(tree.pandas[index]!.name)} aria-pressed={index === at} onClick={() => onOpen(index)}>
                  <Face panda={tree.pandas[index]!} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div ref={box} className={styles.tree} data-measured={width === null ? undefined : ""} data-testid="family-tree">
        <div style={{ height: layout.height }}>
          <svg aria-hidden="true">
            {[...layout.lines].sort((left, right) => Number(left.own) - Number(right.own)).map((line) => (
              <path key={line.key} d={line.path} data-own={line.own ? "" : undefined} data-unsure={line.sure ? undefined : ""} />
            ))}
          </svg>
          {layout.nodes.map(({ x, y, radius, word, ...kin }) => (word === "self" ? (
            <PandaNode
              key={panda.slug}
              panda={panda}
              note={[panda.gone ? t.gone : null, panda.born ? t.born(panda.born.slice(0, 4)) : null].filter(Boolean).join(t.comma)}
              href={`/${locale}/pandas/${panda.slug}`}
              size={radius * 2}
              spot={{ x, y }}
              variant="middle"
              moves
            />
          ) : node(kin, word, { size: radius * 2, spot: { x, y } })))}
          {layout.labels.map((label) => (
            <span key={label.side} className={styles.rail} style={{ left: `calc(50% + ${label.x}px)`, top: label.y }}>{t[label.side]}</span>
          ))}
        </div>
        {layout.narrow ? (
          <>
            {list(t.full, family.full, sibling)}
            {family.father ? list(t.otherChildren(tree.pandas[family.father.at]!.name), family.sameFather, sibling) : null}
            {family.mother ? list(t.otherChildren(tree.pandas[family.mother.at]!.name), family.sameMother, sibling) : null}
            {list(t.ownChildren, family.children, (other) => tree.childWord(other))}
          </>
        ) : null}
      </div>
      <p className={styles.legend}>
        {shown.some((kin) => !kin.sure) ? <span>{t.dashed}</span> : null}
        {panda.gone || shown.some((kin) => tree.pandas[kin.at]!.gone) ? <span>{t.grey}</span> : null}
      </p>
    </section>
  );
}
