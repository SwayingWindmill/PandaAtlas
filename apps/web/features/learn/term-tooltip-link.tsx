"use client";

import type { Route } from "next";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import styles from "./learn.module.css";

export function TermTooltipLink({
  href,
  label,
  termTitle,
  definition,
  tooltipId,
}: {
  href: Route;
  label: string;
  termTitle: string;
  definition: string;
  tooltipId: string;
}) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (linkRef.current?.matches(":hover")) {
      setIsHovered(true);
    }
  }, []);

  useEffect(() => {
    if (!isHovered || dismissed) return;
    function handleDocumentKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setDismissed(true);
      }
    }
    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [isHovered, dismissed]);

  function handlePointerEnter(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "touch") return;
    setIsHovered(true);
    setDismissed(false);
  }

  function handlePointerLeave(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "touch") return;
    setIsHovered(false);
    if (!event.currentTarget.matches(":focus-visible")) {
      setDismissed(false);
    }
  }

  function handleFocus() {
    setDismissed(false);
  }

  function handleBlur() {
    if (!isHovered) {
      setDismissed(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    if (
      event.key === "Escape"
      && !dismissed
      && (isHovered || event.currentTarget.matches(":focus-visible"))
    ) {
      event.stopPropagation();
      setDismissed(true);
    }
  }

  return (
    <Link
      ref={linkRef}
      href={href}
      className={styles.term}
      aria-describedby={tooltipId}
      data-dismissed={dismissed ? "true" : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      {label}
      <span id={tooltipId} aria-hidden="true" className={styles.termCard}>
        <strong>{termTitle}</strong>
        <span>{definition}</span>
      </span>
    </Link>
  );
}
