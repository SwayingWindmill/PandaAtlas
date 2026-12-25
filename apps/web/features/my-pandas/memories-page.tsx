"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useRef, type ReactNode } from "react";

import page from "@/components/ui/full-page.module.css";
import { StatusRegion } from "@/components/ui/status-region";
import { checkinsQueryOptions, fanMutationOptions, seenPandasQueryOptions } from "@/features/fan/api/queries";
import { privateReadStatus, useFanSession } from "@/features/fan/api/session";
import { FanPageShell } from "@/features/my-pandas/fan-page-shell";
import type { PublicLocale } from "@/lib/locales";

import styles from "./fan-page.module.css";

export interface NamedReference {
  id: string;
  name: string;
  href: string;
}

const copy = {
  zh: {
    title: "去过和见过",
    description: "你去过的熊猫的家，还有亲眼见过的熊猫。只有你自己看得到。",
    signedOut: "登录以后，去过哪里、见过谁都会记在这里。",
    visits: "去过的地方",
    noVisits: "还没有记过去哪里看熊猫。",
    places: "在地图上找地方",
    seen: "见过的熊猫",
    noSeen: "还没有记过见到谁。",
    pandas: "看看全部熊猫",
    seenAt: (place: string) => `在${place}见到`,
    noDate: "没记日期",
    noPlace: "这个地方的页面已经不在了",
    noPanda: "这只熊猫的页面已经不在了",
    remove: "删除",
    removeOf: (name: string, day: string) => `删除${name}，${day}`,
    failed: "没删掉，再试一次。",
  },
  en: {
    title: "Visited and seen",
    description: "The panda homes you have visited and the pandas you have seen in person. Only you can see them.",
    signedOut: "Sign in to keep where you went and whom you saw.",
    visits: "Places I visited",
    noVisits: "You have not noted a visit yet.",
    places: "Find places on the map",
    seen: "Pandas I have seen",
    noSeen: "You have not noted a panda yet.",
    pandas: "See all pandas",
    seenAt: (place: string) => `Seen at ${place}`,
    noDate: "No date",
    noPlace: "This place no longer has a page",
    noPanda: "This panda no longer has a page",
    remove: "Delete",
    removeOf: (name: string, day: string) => `Delete ${name}, ${day}`,
    failed: "Not deleted. Try again.",
  },
} as const;

function dayLabel(day: string, locale: PublicLocale): string {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

const latestFirst = (left: string | null | undefined, right: string | null | undefined) => (right ?? "").localeCompare(left ?? "");

export function MemoriesPage({ locale, pandas, places }: { locale: PublicLocale; pandas: NamedReference[]; places: NamedReference[] }) {
  const t = copy[locale];
  const session = useFanSession();
  const enabled = session.status === "ready";
  const checkins = useQuery({ ...checkinsQueryOptions, enabled });
  const seenPandas = useQuery({ ...seenPandasQueryOptions, enabled });
  const pandaById = useMemo(() => new Map(pandas.map((item) => [item.id, item])), [pandas]);
  const placeById = useMemo(() => new Map(places.map((item) => [item.id, item])), [places]);
  const removeCheckin = useMutation(fanMutationOptions.removeCheckin());
  const visitsHeading = useRef<HTMLHeadingElement>(null);
  const seenHeading = useRef<HTMLHeadingElement>(null);
  const removeSeenPanda = useMutation(fanMutationOptions.removeSeenPanda());

  return (
    <FanPageShell
      locale={locale}
      path={`/${locale}/me/memories`}
      title={t.title}
      description={t.description}
      signedOut={t.signedOut}
      status={privateReadStatus(session.status, checkins, seenPandas)}
      onRetry={() => {
        if (session.status !== "ready") return session.refetch();
        for (const read of [checkins, seenPandas]) if (read.isError) void read.refetch();
      }}
    >
      <StatusRegion message={removeCheckin.isError || removeSeenPanda.isError ? t.failed : null} />
      <section aria-labelledby="visits-title">
        <h2 id="visits-title" ref={visitsHeading} tabIndex={-1}>{t.visits}</h2>
        {checkins.data?.length ? (
          <ul className={styles.records}>
            {[...checkins.data].sort((left, right) => latestFirst(left.visitedOn, right.visitedOn)).map((visit) => (
              <Entry
                key={visit.checkinId}
                day={dayLabel(visit.visitedOn, locale)}
                item={placeById.get(visit.placeId)}
                missing={t.noPlace}
                t={t}
                busy={removeCheckin.isPending && removeCheckin.variables === visit.checkinId}
                onRemove={() => removeCheckin.mutate(visit.checkinId, { onSuccess: () => visitsHeading.current?.focus() })}
              >
                {visit.note ? <p>{visit.note}</p> : null}
              </Entry>
            ))}
          </ul>
        ) : <Empty text={t.noVisits} href={`/${locale}/map`} action={t.places} />}
      </section>
      <section aria-labelledby="seen-title">
        <h2 id="seen-title" ref={seenHeading} tabIndex={-1}>{t.seen}</h2>
        {seenPandas.data?.length ? (
          <ul className={styles.records}>
            {[...seenPandas.data].sort((left, right) => latestFirst(left.seenOn, right.seenOn)).map((record) => {
              const place = record.placeId ? placeById.get(record.placeId) : null;
              return (
                <Entry
                  key={record.seenId}
                  day={record.seenOn ? dayLabel(record.seenOn, locale) : t.noDate}
                  item={pandaById.get(record.pandaId)}
                  missing={t.noPanda}
                  t={t}
                  busy={removeSeenPanda.isPending && removeSeenPanda.variables === record.pandaId}
                  onRemove={() => removeSeenPanda.mutate(record.pandaId, { onSuccess: () => seenHeading.current?.focus() })}
                >
                  {place ? <p>{t.seenAt(place.name)}</p> : null}
                  {record.note ? <p>{record.note}</p> : null}
                </Entry>
              );
            })}
          </ul>
        ) : <Empty text={t.noSeen} href={`/${locale}/pandas`} action={t.pandas} />}
      </section>
    </FanPageShell>
  );
}

function Entry({ day, item, missing, t, busy, onRemove, children }: {
  day: string;
  item: NamedReference | undefined;
  missing: string;
  t: (typeof copy)[PublicLocale];
  busy: boolean;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <li>
      <span>{day}</span>
      <div>
        {item ? <Link href={item.href as Route}>{item.name}</Link> : <b>{missing}</b>}
        {children}
      </div>
      <button type="button" className={styles.small} aria-label={t.removeOf(item?.name ?? missing, day)} disabled={busy} onClick={onRemove}>{t.remove}</button>
    </li>
  );
}

function Empty({ text, href, action }: { text: string; href: string; action: string }) {
  return (
    <div className={styles.empty}>
      <p>{text}</p>
      <Link href={href as Route} className={page.quiet}>{action}</Link>
    </div>
  );
}
