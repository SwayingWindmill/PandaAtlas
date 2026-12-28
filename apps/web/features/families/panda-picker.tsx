"use client";

import { useId, useState } from "react";

import { PandaIcon } from "@/components/ui/panda-icon";

import type { FamilyCopy } from "./family-copy";
import type { FamilyTree } from "./family-tree";
import styles from "./family-page.module.css";
import { Face, nameLang } from "./panda-node";

const SHOWN = 6;

/** A field that finds a panda of the tree by name. Shows the chosen one, or asks for one. */
export function PandaPicker({ tree, t, label, chosen, onPick }: {
  tree: FamilyTree;
  t: FamilyCopy;
  label: string;
  chosen?: number;
  onPick: (at: number) => void;
}) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const query = text?.trim().toLocaleLowerCase() ?? "";
  const starts = (name: string | null) => name?.toLocaleLowerCase().startsWith(query) ?? false;
  const has = (name: string | null) => name?.toLocaleLowerCase().includes(query) ?? false;
  const hits = !query ? [] : tree.pandas
    .map((panda, at) => ({ at, rank: starts(panda.name) || starts(panda.alias) ? 0 : has(panda.name) || has(panda.alias) ? 1 : 2 }))
    .filter((hit) => hit.rank < 2)
    .sort((left, right) => left.rank - right.rank)
    .slice(0, SHOWN);
  const current = Math.min(active, hits.length - 1);

  function choose(at: number) {
    setText(null);
    setActive(0);
    onPick(at);
  }

  return (
    <div className={chosen === undefined ? styles.find : styles.pick}>
      <label>
        {chosen === undefined ? <PandaIcon name="find" /> : <Face panda={tree.pandas[chosen]!} />}
        <input
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={query !== ""}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={hits.length ? `${id}-${current}` : undefined}
          autoComplete="off"
          placeholder={chosen === undefined ? label : undefined}
          value={text ?? (chosen === undefined ? "" : tree.pandas[chosen]!.name)}
          onFocus={() => setText("")}
          onBlur={() => setText(null)}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (hits.length) setActive((current + (event.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
            } else if (event.key === "Enter" && hits[current] && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.blur();
              choose(hits[current].at);
            } else if (event.key === "Escape") {
              setText("");
            }
          }}
        />
      </label>
      {/* Pressing an option must not take the focus first, or the list would close before the click. */}
      <ul id={`${id}-list`} role="listbox" aria-label={label} hidden={!hits.length} className={styles.hits} onMouseDown={(event) => event.preventDefault()}>
        {hits.map(({ at }, index) => {
          const panda = tree.pandas[at]!;
          return (
            <li
              key={panda.slug}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === current}
              onClick={() => {
                (document.activeElement as HTMLElement | null)?.blur();
                choose(at);
              }}
            >
              <Face panda={panda} />
              <span><b lang={nameLang(panda.name)}>{panda.name}</b>{panda.born ? <small>{t.born(panda.born.slice(0, 4))}</small> : null}</span>
            </li>
          );
        })}
      </ul>
      <p role="status" className={query && !hits.length ? styles.noHit : "sr-only"}>{query && !hits.length ? t.noMatch : ""}</p>
    </div>
  );
}
