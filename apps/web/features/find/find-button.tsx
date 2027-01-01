"use client";

import { Dialog } from "radix-ui";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { PandaIcon } from "@/components/ui/panda-icon";
import type { PublicLocale } from "@/lib/locales";

import { findCopy } from "./find-copy";
import { loadFindIndex } from "./find-index";
import { FindPandaWorkspace } from "./find-panda";
import styles from "./find.module.css";

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/u.test(target.tagName));

/** The search in the header. It opens over the whole page, out of its own button; "/" opens it too. */
export function FindButton({ locale }: { locale: PublicLocale }) {
  const t = findCopy[locale];
  const [from, setFrom] = useState<{ x: number; y: number; path: string } | null>(null);
  const path = usePathname();
  // Going back leaves it behind with its page, for good.
  if (from && from.path !== path) setFrom(null);
  const button = useRef<HTMLButtonElement>(null);

  const open = () => {
    const box = button.current!.getBoundingClientRect();
    setFrom({ x: box.x + box.width / 2, y: box.y + box.height / 2, path });
  };
  const close = () => setFrom(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.defaultPrevented) return;
      // Another dialog that is open keeps the keys.
      if (isTyping(event.target) || document.querySelector("[role=dialog], dialog[open]")) return;
      event.preventDefault();
      button.current?.click();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const prepare = () => loadFindIndex(locale);
  return (
    <Dialog.Root open={from !== null} onOpenChange={(next) => (next ? open() : close())}>
      <Dialog.Trigger asChild>
        <button ref={button} type="button" className={styles.opener} aria-label={t.open} onPointerEnter={prepare} onFocus={prepare}>
          <PandaIcon name="find" />
          <span>{t.open}</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          className={styles.dialog}
          style={{ "--from-x": `${from?.x ?? 0}px`, "--from-y": `${from?.y ?? 0}px` } as CSSProperties}
        >
          <Dialog.Title className="sr-only">{t.title}</Dialog.Title>
          <Dialog.Description className="sr-only">{t.description}</Dialog.Description>
          <FindPandaWorkspace
            locale={locale}
            onLeave={close}
            close={<Dialog.Close className={styles.close} aria-label={t.close}><PandaIcon name="cross" /></Dialog.Close>}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
