"use client";

import * as React from "react";

import { resolveToggleAccessibleName } from "./accessibility-helpers";

export interface ToggleButtonProps
  extends Omit<React.ComponentProps<"button">, "type" | "aria-pressed" | "children"> {
  pressed: boolean;
  /** Visible text label rendered inside the button. Always kept at the start of the accessible name. */
  label: string;
  /** Optional extra context appended after the visible label in aria-label (e.g. entity or category name). */
  accessibleContext?: string;
  /** Separator between visible label and accessibleContext. Defaults to ": ". */
  accessibleContextSeparator?: string;
  /** Optional decorative leading icon. */
  icon?: React.ReactNode;
}

function ToggleButton({
  pressed,
  label,
  accessibleContext,
  accessibleContextSeparator = ": ",
  icon,
  "aria-label": ariaLabel,
  ...props
}: ToggleButtonProps) {
  const computedAriaLabel = resolveToggleAccessibleName({
    label,
    accessibleContext,
    accessibleContextSeparator,
    ariaLabel,
  });

  return (
    <button
      type="button"
      data-slot="toggle-button"
      aria-pressed={pressed}
      aria-label={computedAriaLabel}
      {...props}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export { ToggleButton };
