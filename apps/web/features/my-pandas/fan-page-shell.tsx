"use client";

import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { signInHref, type PrivateReadStatus } from "@/features/fan/api/session";
import { focusHeading } from "@/lib/focus-heading";
import type { PublicLocale } from "@/lib/locales";

import styles from "./fan-page.module.css";

const copy = {
  zh: { back: "我的熊猫", loading: "正在读取……", signIn: "登录", failed: "暂时读不出来。", retry: "再试一次" },
  en: { back: "My Pandas", loading: "Loading…", signIn: "Sign in", failed: "This cannot be read right now.", retry: "Try again" },
} as const;

/** A page of things the account keeps. What is on it shows once it has been read. */
export function FanPageShell({ locale, path, title, description, signedOut, status, onRetry, children }: {
  locale: PublicLocale;
  /** Where signing in leads back to. */
  path: string;
  title: string;
  description: string;
  /** What signing in brings here. */
  signedOut: string;
  status: PrivateReadStatus;
  onRetry: () => void;
  children: ReactNode;
}) {
  const t = copy[locale];
  return (
    <div className={`${page.page} ${styles.page}`}>
      <header>
        <Link href={`/${locale}/me` as Route} className={page.quiet}>{t.back}</Link>
        <h1>{title}</h1>
        <p>{description}</p>
      </header>
      {status === "loading" ? <p role="status">{t.loading}</p>
        : status === "signed-out" ? (
          <div className={styles.signedOut}>
            <p>{signedOut}</p>
            <Link href={signInHref(path) as Route} className={page.primary}>{t.signIn}</Link>
          </div>
        )
        : status !== "ready" ? (
          <p role="alert" className={styles.failure}>
            {t.failed}
            <button type="button" className={page.quiet} onClick={(event) => { focusHeading(event.currentTarget); onRetry(); }}><PandaIcon name="again" />{t.retry}</button>
          </p>
        )
        : children}
    </div>
  );
}
