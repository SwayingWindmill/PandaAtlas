"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";

import { FamilyTree } from "@zhipanda/my-panda/family";

import page from "@/components/ui/full-page.module.css";
import type { PublicLocale } from "@/lib/locales";

import { familyCopy } from "./family-copy";
import type { FamilyPanda, PandaTree } from "./family-panda";
import { FamilyStage } from "./family-stage";
import { FamilyThread } from "./family-thread";
import styles from "./family-page.module.css";
import { Face, nameLang } from "./panda-node";

const EIMEI = "eimei-shirahama";
const FIRST_OF_LINE = "meimei-shirahama";
const LINE_SIZES = [200, 172, 144, 116];

export function FamilyPage({ locale, pandas, start, eimeiCredit }: {
  locale: PublicLocale;
  pandas: FamilyPanda[];
  /** The slug of the panda whose family is shown first. */
  start: string;
  eimeiCredit: string | null;
}) {
  const t = familyCopy[locale];
  const tree = useMemo(() => new FamilyTree(pandas), [pandas]);
  const [at, setAt] = useState(() => tree.find(start));

  useEffect(() => {
    const read = () => {
      const asked = tree.find(new URLSearchParams(window.location.search).get("focus"));
      setAt(asked < 0 ? tree.find(start) : asked);
    };
    // Coming back from another page can bring the family this page was first opened with, not the one in the address.
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [tree, start]);

  const familyHref = (index: number) => `/${locale}/families?focus=${tree.pandas[index]!.slug}`;
  function open(index: number) {
    if (index === at) return;
    window.history.pushState(null, "", familyHref(index));
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAt(index);
    else document.startViewTransition(() => flushSync(() => setAt(index)));
  }
  /** From further down the page, the family is drawn at the top. */
  function openAbove(index: number) {
    open(index);
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  return (
    <div className={`${page.page} ${styles.family}`} data-testid="family-page">
      <FamilyStage locale={locale} tree={tree} t={t} at={at} familyHref={familyHref} onOpen={open} />
      <FamilyThread tree={tree} t={t} familyHref={familyHref} onOpen={openAbove} />
      <Eimei tree={tree} t={t} credit={eimeiCredit} familyHref={familyHref} onOpen={openAbove} />
      <Generations tree={tree} t={t} />
      <p className={styles.foot}>{t.foot}</p>
    </div>
  );
}

function Eimei({ tree, t, credit, familyHref, onOpen }: {
  tree: PandaTree;
  t: (typeof familyCopy)[PublicLocale];
  credit: string | null;
  familyHref: (at: number) => string;
  onOpen: (at: number) => void;
}) {
  const at = tree.find(EIMEI);
  const children = at < 0 ? [] : tree.childrenOf(at);
  if (!children.length) return null;
  const eimei = tree.pandas[at]!;
  const mothers = new Map<number, number>();
  for (const child of children) {
    const mother = tree.pandas[child.at]!.mother;
    if (mother) mothers.set(mother.at, (mothers.get(mother.at) ?? 0) + 1);
  }
  const [title, count] = t.eimei(eimei.name);
  return (
    <section className={`${styles.section} ${styles.eimei}`} aria-labelledby="family-eimei-title">
      <figure>
        <Face panda={eimei} lazy inColour />
        <figcaption>{[eimei.gone ? t.hasDied(eimei.name) : null, credit ? t.credit(credit) : null].filter(Boolean).join(t.stop)}</figcaption>
      </figure>
      <div>
        <h2 id="family-eimei-title">{title}<span>{count(children.length)}</span></h2>
        <p className={styles.lede}>{t.eimeiText([...mothers].map(([mother, born]) => [tree.pandas[mother]!.name, born]))}</p>
        <ul className={styles.children}>
          {children.map((child) => {
            const panda = tree.pandas[child.at]!;
            return (
              <li key={panda.slug}>
                <a
                  href={familyHref(child.at)}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    onOpen(child.at);
                  }}
                >
                  <Face panda={panda} lazy />
                  <b lang={nameLang(panda.name)}>{panda.name}</b>
                  {panda.born ? <small>{panda.born.slice(0, 4)}</small> : null}
                  {panda.gone ? <span className="sr-only">{t.gone}</span> : null}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Generations({ tree, t }: { tree: PandaTree; t: (typeof familyCopy)[PublicLocale] }) {
  const first = tree.find(FIRST_OF_LINE);
  const line = first < 0 ? [] : tree.lineFrom(first).map((at) => tree.pandas[at]!);
  const [oldest, youngest] = [line[0], line.at(-1)];
  if (line.length < 4 || !oldest?.born || !youngest?.born) return null;
  return (
    <section className={`${styles.section} ${styles.generations}`} aria-labelledby="family-generations-title">
      <h2 id="family-generations-title">{t.generations(line.length)}</h2>
      <p className={styles.lede}>{t.generationsText(oldest.name, oldest.born.slice(0, 4), youngest.name, youngest.born.slice(0, 4), line.length)}</p>
      <ol>
        {line.map((panda, index) => (
          <li key={panda.slug} style={{ "--size": `${LINE_SIZES[index] ?? 100}px` } as CSSProperties}>
            <Face panda={panda} lazy inColour />
            <div>
              <b lang={nameLang(panda.name)}>{panda.name}</b>
              <small>{[panda.born ? t.born(panda.born.slice(0, 4)) : null, panda.gone ? t.gone : null].filter(Boolean).join(t.comma)}</small>
              {index ? <small>{t.step(line[index - 1]!.name, t.nodes[tree.childWord(tree.find(panda.slug))])}</small> : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
