"use client";

import type { Route } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { pandaBookQueryOptions } from "@/features/fan/api/queries";
import { privateReadStatus, signInHref, useFanSession } from "@/features/fan/api/session";
import type { PandaBookEntry } from "@/features/fan/api/types";
import { FanPageError, FanPageLoading, FanPageShell, FanPageSignedOut } from "@/features/my-pandas/fan-page-shell";
import type { PublicLocale } from "@/lib/locales";

export interface PandaBookPanda {
  id: string;
  name: string;
  alternateName: string | null;
  href: string;
  imageUrl: string | null;
  imageAlt: string;
}

const copy = {
  zh: {
    eyebrow: "我的熊猫 · 图鉴",
    title: "熊猫图鉴",
    body: "在小游戏里认识的熊猫会收进这里。这里只有你自己的进度，没有排行榜。",
    progress: (known: number, total: number) => `已认识 ${known} / ${total} 只`,
    progressLabel: "图鉴进度",
    empty: "图鉴里还没有熊猫",
    emptyBody: "玩一局每日一猫或猜熊猫，保存结果后，那只熊猫就会收进图鉴。",
    daily: "玩每日一猫",
    guess: "玩猜熊猫",
    signIn: "登录后查看你的熊猫图鉴，网站和 App 同步。",
    signInAction: "登录",
    loading: "正在打开图鉴……",
    unavailable: "图鉴暂时无法读取。",
    met: (date: string, game: PandaBookEntry["firstGame"]) =>
      `${date} 在${game === "daily_panda" ? "每日一猫" : "猜熊猫"}里认识`,
    timesMet: (count: number) => `遇到过 ${count} 次`,
  },
  en: {
    eyebrow: "My Pandas · Panda book",
    title: "Panda book",
    body: "Pandas you meet in the games are collected here. It shows your own progress only; there is no leaderboard.",
    progress: (known: number, total: number) => `${known} of ${total} pandas met`,
    progressLabel: "Panda book progress",
    empty: "No pandas in your book yet",
    emptyBody: "Play Daily Panda or Guess Panda and save the result to add that panda to your book.",
    daily: "Play Daily Panda",
    guess: "Play Guess Panda",
    signIn: "Sign in to see your panda book, synced between the website and the app.",
    signInAction: "Sign in",
    loading: "Opening your panda book…",
    unavailable: "Your panda book is temporarily unavailable.",
    met: (date: string, game: PandaBookEntry["firstGame"]) =>
      `Met on ${date} in ${game === "daily_panda" ? "Daily Panda" : "Guess Panda"}`,
    timesMet: (count: number) => `Met ${count} times`,
  },
} as const;

export function PandaBookPage({ locale, pandas }: { locale: PublicLocale; pandas: PandaBookPanda[] }) {
  const session = useFanSession();
  const book = useQuery({ ...pandaBookQueryOptions, enabled: session.status === "ready" });
  const pandaById = useMemo(() => new Map(pandas.map((panda) => [panda.id, panda])), [pandas]);
  const t = copy[locale];
  const status = privateReadStatus(session.status, book);
  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString(locale === "zh" ? "zh-CN" : "en", { year: "numeric", month: "short", day: "numeric" });

  const readyBook = status === "ready" ? book.data : undefined;
  // Not rounded, so the first few pandas still show on the bar.
  const percent = readyBook && readyBook.publishedCount !== 0
    ? (readyBook.knownCount / readyBook.publishedCount) * 100
    : 0;
  const gameLinks = (
    <div className="flex flex-wrap gap-3">
      <Link href={`/${locale}/games/daily` as Route} className="inline-flex min-h-12 items-center rounded-xl bg-[var(--accent)] px-5 py-3 font-semibold text-white">
        {t.daily}
      </Link>
      <Link href={`/${locale}/games/guess` as Route} className="inline-flex min-h-12 items-center rounded-xl border border-[var(--pa-color-accent-border-14)] px-5 py-3 font-semibold">
        {t.guess}
      </Link>
    </div>
  );

  return (
    <FanPageShell
      className="grid gap-9 py-10 sm:py-14"
      titleClassName="mt-3 text-4xl font-semibold sm:text-5xl"
      eyebrow={t.eyebrow}
      eyebrowIcon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
      title={t.title}
      description={t.body}
      headerExtra={readyBook ? (
        <div className="mt-6 grid max-w-md gap-2">
          <p className="font-semibold" id="panda-book-progress">{t.progress(readyBook.knownCount, readyBook.publishedCount)}</p>
          <Progress value={percent} aria-labelledby="panda-book-progress" />
        </div>
      ) : null}
    >
      {status === "loading" ? (
        <FanPageLoading message={t.loading} />
      ) : status === "signed-out" ? (
        <FanPageSignedOut
          message={t.signIn}
          actionLabel={t.signInAction}
          href={signInHref(`/${locale}/me/panda-book`) as Route}
        />
      ) : readyBook === undefined ? (
        <FanPageError message={t.unavailable} />
      ) : (
        <>
          {readyBook.items.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t.title}>
              {readyBook.items.map((entry) => {
                const panda = pandaById.get(entry.pandaId);
                if (!panda) return null;
                return (
                  <li key={entry.pandaId}>
                    <Link href={panda.href as Route} className="block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                      <Card className="h-full gap-4 overflow-hidden pt-0">
                        {panda.imageUrl ? (
                          <div
                            role="img"
                            aria-label={panda.imageAlt}
                            className="aspect-[4/3] bg-[var(--pa-color-accent-border-10)] bg-cover bg-center"
                            style={{ backgroundImage: `url(${JSON.stringify(panda.imageUrl)})` }}
                          />
                        ) : (
                          <div className="aspect-[4/3] bg-[var(--pa-color-accent-border-10)]" aria-hidden="true" />
                        )}
                        <CardHeader>
                          <CardTitle className="text-lg">{panda.name}</CardTitle>
                          {panda.alternateName ? <CardDescription>{panda.alternateName}</CardDescription> : null}
                        </CardHeader>
                        <CardContent className="grid gap-1 text-sm text-[var(--muted)]">
                          <p>{t.met(formatDate(entry.firstMetAt), entry.firstGame)}</p>
                          {entry.timesMet > 1 ? <p>{t.timesMet(entry.timesMet)}</p> : null}
                        </CardContent>
                      </Card>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty className="border border-dashed border-[var(--pa-color-accent-border-18)]">
              <EmptyHeader>
                <EmptyMedia variant="icon"><BookOpen aria-hidden="true" /></EmptyMedia>
                <EmptyTitle>{t.empty}</EmptyTitle>
                <EmptyDescription>{t.emptyBody}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>{gameLinks}</EmptyContent>
            </Empty>
          )}

          {readyBook.items.length ? gameLinks : null}
        </>
      )}
    </FanPageShell>
  );
}
