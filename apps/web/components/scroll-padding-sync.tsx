"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const FOCUS_RING_BUFFER_PX = 16;
const STICKY_CHROME_SELECTOR = '[data-sticky-chrome="top"], [data-sticky-chrome="bottom"]';

function nodeMayAffectStickyChrome(node: Node): boolean {
  if (!(node instanceof Element)) return false;
  return node.matches(STICKY_CHROME_SELECTOR) || node.querySelector(STICKY_CHROME_SELECTOR) !== null;
}

export function ScrollPaddingSync() {
  const pathname = usePathname();
  const lastTopRef = useRef<number | null>(null);
  const lastBottomRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const observed = new Set<Element>();
    let rafId: number | null = null;

    const applyScrollPadding = () => {
      rafId = null;

      let topHeight = 0;
      let bottomHeight = 0;

      // Batch all geometry reads before writing CSS custom properties.
      for (const element of observed) {
        if (!element.isConnected) continue;
        const height = Math.ceil(element.getBoundingClientRect().height);
        if (height <= 0) continue;

        const edge = element.getAttribute("data-sticky-chrome");
        if (edge === "top") {
          topHeight += height;
        } else if (edge === "bottom") {
          bottomHeight += height;
        }
      }

      const nextTop = topHeight + FOCUS_RING_BUFFER_PX;
      const nextBottom = bottomHeight + FOCUS_RING_BUFFER_PX;

      if (lastTopRef.current !== nextTop) {
        lastTopRef.current = nextTop;
        root.style.setProperty("--pa-scroll-padding-top", `${nextTop}px`);
      }

      if (lastBottomRef.current !== nextBottom) {
        lastBottomRef.current = nextBottom;
        root.style.setProperty("--pa-scroll-padding-bottom", `${nextBottom}px`);
      }
    };

    const scheduleApply = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyScrollPadding);
    };

    const resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(scheduleApply)
      : null;

    const syncObservedElements = () => {
      const current = new Set<Element>(document.querySelectorAll(STICKY_CHROME_SELECTOR));

      for (const element of observed) {
        if (!current.has(element)) {
          resizeObserver?.unobserve(element);
          observed.delete(element);
        }
      }

      for (const element of current) {
        if (!observed.has(element)) {
          observed.add(element);
          resizeObserver?.observe(element);
        }
      }
    };

    const mutationObserver = typeof MutationObserver !== "undefined" && document.body
      ? new MutationObserver((mutations) => {
          let changed = false;
          for (const mutation of mutations) {
            if (mutation.type === "attributes") {
              changed = true;
              break;
            }
            for (const node of mutation.addedNodes) {
              if (nodeMayAffectStickyChrome(node)) {
                changed = true;
                break;
              }
            }
            if (changed) break;
            for (const node of mutation.removedNodes) {
              if (nodeMayAffectStickyChrome(node)) {
                changed = true;
                break;
              }
            }
            if (changed) break;
          }

          if (changed) {
            syncObservedElements();
            scheduleApply();
          }
        })
      : null;

    syncObservedElements();
    applyScrollPadding();

    if (mutationObserver && document.body) {
      mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-sticky-chrome"],
      });
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      observed.clear();
    };
  }, [pathname]);

  return null;
}
