"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

export function focusElement(element: HTMLElement | null) {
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

export interface UseFocusReturnOptions {
  targetRef?: RefObject<HTMLElement | null>;
  returnToRef?: RefObject<HTMLElement | null>;
}

export function useFocusReturn(isOpen: boolean, options: UseFocusReturnOptions = {}) {
  const { targetRef, returnToRef } = options;
  const savedTriggerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(isOpen);

  const captureTrigger = useCallback(() => {
    if (typeof document === "undefined") return;
    const active = document.activeElement;
    savedTriggerRef.current = active instanceof HTMLElement ? active : null;
  }, []);

  const restoreFocus = useCallback(() => {
    const destination = returnToRef?.current ?? savedTriggerRef.current;
    focusElement(destination);
    savedTriggerRef.current = null;
  }, [returnToRef]);

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (!wasOpen && isOpen) {
      captureTrigger();
      focusElement(targetRef?.current ?? null);
    } else if (wasOpen && !isOpen) {
      restoreFocus();
    }
  }, [captureTrigger, isOpen, restoreFocus, targetRef]);

  return {
    captureTrigger,
    restoreFocus,
    moveFocusTo: focusElement,
  };
}
