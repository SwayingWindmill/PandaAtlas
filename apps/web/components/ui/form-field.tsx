"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { buildDescribedBy } from "./accessibility-helpers";

export interface FormFieldControlProps {
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-required"?: boolean;
}

export interface FormFieldProps {
  label: React.ReactNode;
  error?: string | null;
  hint?: React.ReactNode;
  required?: boolean;
  errorRole?: "alert";
  id?: string;
  className?: string;
  labelClassName?: string;
  hintClassName?: string;
  errorClassName?: string;
  children:
    | React.ReactElement<FormFieldControlProps>
    | ((controlProps: FormFieldControlProps) => React.ReactNode);
}

function FormField({
  label,
  error,
  hint,
  required,
  errorRole,
  id,
  className,
  labelClassName,
  hintClassName,
  errorClassName,
  children,
}: FormFieldProps) {
  const generatedId = React.useId();
  const childId = typeof children === "function" ? undefined : children.props.id;
  const controlId = id ?? childId ?? `${generatedId}-control`;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const hasError = Boolean(error && error.trim().length > 0);
  const existingDescribedBy =
    typeof children === "function" ? undefined : children.props["aria-describedby"];

  const describedBy = buildDescribedBy(
    existingDescribedBy,
    hint ? hintId : undefined,
    hasError ? errorId : undefined,
  );

  const controlProps: FormFieldControlProps = {
    id: controlId,
    "aria-invalid": hasError,
    "aria-describedby": describedBy,
    ...(required ? { "aria-required": true } : {}),
  };

  const control =
    typeof children === "function"
      ? children(controlProps)
      : React.cloneElement(children, controlProps);

  return (
    <div data-slot="form-field" className={cn("grid gap-2", className)}>
      <label htmlFor={controlId} className={labelClassName}>
        {label}
      </label>
      {control}
      {hint ? (
        <p
          id={hintId}
          data-slot="form-field-hint"
          className={cn("text-xs text-muted-foreground", hintClassName)}
        >
          {hint}
        </p>
      ) : null}
      {hasError ? (
        <p
          id={errorId}
          data-slot="form-field-error"
          role={errorRole}
          className={cn("text-sm text-destructive", errorClassName)}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export { FormField };
