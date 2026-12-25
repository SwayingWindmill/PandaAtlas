"use client";

import { useEffect, useRef, type RefObject } from "react";

function focusElement(element: HTMLElement | null) {
  if (!element || !element.isConnected) return;
  element.focus();
}

export function useFocusTransition<T extends HTMLElement>(
  targetRef: RefObject<T | null>,
  triggerKey: unknown,
  enabled = true,
) {
  const previousKeyRef = useRef<unknown>(undefined);

  useEffect(() => {
    if (!enabled) {
      previousKeyRef.current = triggerKey;
      return;
    }
    if (previousKeyRef.current === triggerKey) return;
    previousKeyRef.current = triggerKey;
    focusElement(targetRef.current);
  }, [enabled, targetRef, triggerKey]);
}
