"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface StatusRegionProps
  extends Omit<React.ComponentProps<"p">, "role" | "aria-live" | "children"> {
  message?: string | null;
  visuallyHidden?: boolean;
}

/**
 * Permanently mounted polite live region (WCAG 4.1.3 / ARIA22).
 * Stays in the DOM even when empty so assistive technologies reliably announce updates.
 */
function StatusRegion({
  message,
  visuallyHidden = false,
  className,
  ...props
}: StatusRegionProps) {
  const hasMessage = Boolean(message && message.trim().length > 0);
  return (
    <p
      data-slot="status-region"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(visuallyHidden || !hasMessage ? "sr-only" : className)}
      {...props}
    >
      {hasMessage ? message : ""}
    </p>
  );
}

export { StatusRegion };
