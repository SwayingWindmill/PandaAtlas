"use client";

import type { Route } from "next";
import Link from "next/link";
import { LogIn } from "lucide-react";
import type { ReactNode } from "react";

export function FanPageShell({
  eyebrow,
  eyebrowIcon,
  title,
  description,
  headerExtra,
  className = "grid gap-12 py-10",
  titleClassName = "mt-3 text-4xl sm:text-5xl",
  children,
}: {
  eyebrow: string;
  eyebrowIcon?: ReactNode;
  title: string;
  description: string;
  headerExtra?: ReactNode;
  className?: string;
  titleClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <header className="max-w-3xl">
        {eyebrowIcon ? (
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
            {eyebrowIcon}
            {eyebrow}
          </div>
        ) : (
          <p className="text-sm font-semibold text-[var(--accent)]">{eyebrow}</p>
        )}
        <h1 className={titleClassName} style={{ fontFamily: "var(--font-display)" }}>
          {title}
        </h1>
        <p className="mt-4 text-base leading-8 text-[var(--muted)]">{description}</p>
        {headerExtra}
      </header>
      {children}
    </div>
  );
}

export function FanPageLoading({ message }: { message: string }) {
  return (
    <p className="py-4 text-sm text-[var(--muted)]" role="status">
      {message}
    </p>
  );
}

export function FanPageSignedOut({
  message,
  actionLabel,
  href,
}: {
  message: string;
  actionLabel: string;
  href: Route;
}) {
  return (
    <section className="rounded-2xl border border-[var(--pa-color-accent-border-12)] bg-[var(--card)] p-6 sm:p-8">
      <LogIn aria-hidden="true" />
      <p className="mt-4 text-lg font-semibold">{message}</p>
      <Link
        href={href}
        className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-[var(--accent)] px-5 py-3 font-semibold text-white"
      >
        {actionLabel}
      </Link>
    </section>
  );
}

export function FanPageError({ message }: { message: string }) {
  return (
    <p className="rounded-xl border border-[var(--pa-color-accent-border-12)] bg-[var(--card)] p-5" role="alert">
      {message}
    </p>
  );
}
