"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";

import { FaceGrid, FaceItem } from "@/components/ui/face-grid";
import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { StatusRegion } from "@/components/ui/status-region";
import { collectionsQueryOptions, fanMutationOptions, favoritesQueryOptions } from "@/features/fan/api/queries";
import { privateReadStatus, useFanSession } from "@/features/fan/api/session";
import type { FanCollection } from "@/features/fan/api/types";
import { FanPageShell } from "@/features/my-pandas/fan-page-shell";
import type { PandaFaceCard } from "@/features/my-pandas/panda-face-card";
import { useFaces } from "@/features/my-pandas/use-faces";
import { ApiRequestError } from "@/lib/api/request";
import type { PublicLocale } from "@/lib/locales";

import styles from "./fan-page.module.css";

const copy = {
  zh: {
    title: "我的合集",
    description: "把收藏的熊猫分成几组。只有你自己看得到。",
    signedOut: "登录以后，就能把收藏的熊猫分成几组。",
    name: "合集的名字",
    placeholder: "比如：成都想见的",
    create: "新建合集",
    noFavorites: "合集里放的是你收藏的熊猫。先去收藏几只吧。",
    browse: "看看全部熊猫",
    rename: "改名",
    save: "保存",
    cancel: "不改了",
    remove: "删除合集",
    add: "放进熊猫",
    addTo: (panda: string, collection: string) => `把${panda}放进${collection}`,
    takeOut: "拿出来",
    takeOutOf: (panda: string, collection: string) => `把${panda}从${collection}里拿出来`,
    empty: "这个合集还是空的。",
    failed: "没存上，再试一次。",
    duplicate: "已经有一个同名的合集了。",
    facesFailed: "熊猫的照片没加载出来。",
    retry: "再试一次",
  },
  en: {
    title: "My collections",
    description: "Sort your favorites into groups. Only you can see them.",
    signedOut: "Sign in to sort your favorites into groups.",
    name: "Name of the collection",
    placeholder: "Such as: To see in Chengdu",
    create: "New collection",
    noFavorites: "Collections hold your favorite pandas. Favorite a few first.",
    browse: "See all pandas",
    rename: "Rename",
    save: "Save",
    cancel: "Cancel",
    remove: "Delete collection",
    add: "Add pandas",
    addTo: (panda: string, collection: string) => `Add ${panda} to ${collection}`,
    takeOut: "Take out",
    takeOutOf: (panda: string, collection: string) => `Take out ${panda} from ${collection}`,
    empty: "This collection is empty.",
    failed: "Not saved. Try again.",
    duplicate: "You already have a collection with this name.",
    facesFailed: "The panda photos did not load.",
    retry: "Try again",
  },
} as const;

type Copy = (typeof copy)[PublicLocale];

export function CollectionsPage({ locale }: { locale: PublicLocale }) {
  const t = copy[locale];
  const session = useFanSession();
  const enabled = session.status === "ready";
  const favorites = useQuery({ ...favoritesQueryOptions, enabled });
  const collections = useQuery({ ...collectionsQueryOptions, enabled });
  const [newName, setNewName] = useState("");
  const [feedback, setFeedback] = useState("");

  const favoriteIds = useMemo(() => favorites.data?.map((item) => item.pandaId) ?? [], [favorites.data]);
  const ids = useMemo(
    () => [...new Set([...favoriteIds, ...(collections.data ?? []).flatMap((item) => item.pandaIds)])],
    [favoriteIds, collections.data],
  );
  const { faces, failed, retry } = useFaces(ids, locale);
  const faceById = new Map(faces.map((face) => [face.id, face]));
  const facesOf = (pandaIds: readonly string[]) => pandaIds.flatMap((id) => faceById.get(id) ?? []);

  const clearFeedback = { onMutate: () => setFeedback("") };
  const create = useMutation({ ...fanMutationOptions.createCollection(), ...clearFeedback });
  const rename = useMutation({ ...fanMutationOptions.renameCollection(), ...clearFeedback });
  const remove = useMutation({ ...fanMutationOptions.deleteCollection(), ...clearFeedback });
  const membership = useMutation({ ...fanMutationOptions.setCollectionMembership(), ...clearFeedback });
  // Only a name can collide; any other refused write is an outage to the visitor.
  const nameFailed = (error: Error) =>
    setFeedback(error instanceof ApiRequestError && error.status === 409 ? t.duplicate : t.failed);
  const writeFailed = () => setFeedback(t.failed);

  function createCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newName.trim();
    if (name) create.mutate(name, { onSuccess: () => setNewName(""), onError: nameFailed });
  }

  return (
    <FanPageShell
      locale={locale}
      path={`/${locale}/me/collections`}
      title={t.title}
      description={t.description}
      signedOut={t.signedOut}
      status={privateReadStatus(session.status, favorites, collections)}
      onRetry={() => {
        if (session.status !== "ready") return session.refetch();
        for (const read of [favorites, collections]) if (read.isError) void read.refetch();
      }}
    >
      {!favoriteIds.length && !collections.data?.length ? (
        <div className={styles.empty}>
          <p>{t.noFavorites}</p>
          <Link href={`/${locale}/pandas` as Route} className={page.primary}>{t.browse}</Link>
        </div>
      ) : (
        <>
          <form className={styles.field} onSubmit={createCollection}>
            <label className="sr-only" htmlFor="new-collection-name">{t.name}</label>
            <input id="new-collection-name" value={newName} maxLength={80} placeholder={t.placeholder} onChange={(event) => setNewName(event.target.value)} />
            <button type="submit" className={page.solid} disabled={!newName.trim() || create.isPending}>{t.create}</button>
          </form>
          <StatusRegion message={feedback} />
          {failed ? (
            <p role="alert" className={styles.failure}>
              {t.facesFailed}
              <button type="button" className={page.quiet} onClick={retry}><PandaIcon name="again" />{t.retry}</button>
            </p>
          ) : null}
          {collections.data?.map((collection) => (
            <Collection
              key={collection.collectionId}
              collection={collection}
              locale={locale}
              t={t}
              members={facesOf(collection.pandaIds)}
              others={facesOf(favoriteIds.filter((id) => !collection.pandaIds.includes(id)))}
              busy={membership.isPending}
              onRename={(name) => rename.mutate({ collectionId: collection.collectionId, name }, { onError: nameFailed })}
              onRemove={() => remove.mutate(collection.collectionId, { onError: writeFailed })}
              onMembership={(pandaId, member) => membership.mutate({ collectionId: collection.collectionId, pandaId, member }, { onError: writeFailed })}
            />
          ))}
        </>
      )}
    </FanPageShell>
  );
}

function Collection({ collection, locale, t, members, others, busy, onRename, onRemove, onMembership }: {
  collection: FanCollection;
  locale: PublicLocale;
  t: Copy;
  members: PandaFaceCard[];
  /** Favorites that are not in it yet. */
  others: PandaFaceCard[];
  busy: boolean;
  onRename: (name: string) => void;
  onRemove: () => void;
  onMembership: (pandaId: string, member: boolean) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const titleId = `collection-${collection.collectionId}`;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = editing?.trim();
    if (!name) return;
    if (name !== collection.name) onRename(name);
    setEditing(null);
  }

  return (
    <section className={styles.collection} aria-labelledby={titleId}>
      <div className={styles.heading}>
        <h2 id={titleId}>{collection.name}</h2>
        {editing === null ? (
          <button type="button" className={styles.small} onClick={() => setEditing(collection.name)}>{t.rename}</button>
        ) : null}
        <button type="button" className={styles.small} onClick={onRemove}>{t.remove}</button>
      </div>
      {editing === null ? null : (
        <form className={styles.field} onSubmit={save}>
          <input aria-label={t.name} value={editing} maxLength={80} autoFocus onChange={(event) => setEditing(event.target.value)} />
          <button type="submit" className={page.solid} disabled={!editing.trim()}>{t.save}</button>
          <button type="button" className={page.quiet} onClick={() => setEditing(null)}>{t.cancel}</button>
        </form>
      )}
      {collection.pandaIds.length ? (
        <FaceGrid label={collection.name}>
          {members.map((face) => (
            <FaceItem key={face.id} href={`/${locale}/pandas/${face.slug}`} name={face.name} photo={face.photo} focus={face.focus}>
              <button
                type="button"
                className={styles.small}
                aria-label={t.takeOutOf(face.name, collection.name)}
                disabled={busy}
                onClick={() => onMembership(face.id, false)}
              >
                {t.takeOut}
              </button>
            </FaceItem>
          ))}
        </FaceGrid>
      ) : <p>{t.empty}</p>}
      {others.length ? (
        <details className={styles.add}>
          <summary>{t.add}</summary>
          <ul>
            {others.map((face) => (
              <li key={face.id}>
                <button type="button" aria-label={t.addTo(face.name, collection.name)} disabled={busy} onClick={() => onMembership(face.id, true)}>{face.name}</button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
