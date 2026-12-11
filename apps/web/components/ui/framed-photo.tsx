"use client";

/* eslint-disable @next/next/no-img-element */

import { ImageOff } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

export interface FramedPhotoProps {
  src?: string | null;
  alt: string;
  fallbackText?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  className?: string;
}

export function FramedPhoto({
  src,
  alt,
  fallbackText,
  loading,
  fetchPriority,
  className,
}: FramedPhotoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const loadFailed = Boolean(src) && failedSrc === src;
  const available = Boolean(src) && !loadFailed;

  if (available && src) {
    return (
      <div className={cn("overflow-hidden bg-[var(--pa-color-accent-border-10)]", className)}>
        <img
          src={src}
          alt={alt}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          onError={() => setFailedSrc(src)}
          onLoad={() => {
            if (failedSrc !== null) setFailedSrc(null);
          }}
          className="h-full w-full object-cover object-center"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 bg-[var(--pa-color-accent-border-10)] p-6 text-center text-[var(--muted)]",
        className,
      )}
      role={loadFailed ? "status" : undefined}
      aria-hidden={loadFailed ? undefined : true}
    >
      {loadFailed ? (
        <>
          <ImageOff className="h-6 w-6 shrink-0" aria-hidden="true" />
          {fallbackText ? <p className="text-sm">{fallbackText}</p> : null}
        </>
      ) : null}
    </div>
  );
}
