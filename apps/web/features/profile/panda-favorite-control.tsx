"use client";

import type { Route } from "next";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { StatusRegion } from "@/components/ui/status-region";
import { ToggleButton } from "@/components/ui/toggle-button";
import { fanMutationOptions, favoritesQueryOptions } from "@/features/fan/api/queries";
import { beginSignIn, privateReadStatus, redirectedToSignIn, useFanSession } from "@/features/fan/api/session";
import { isEngagementUiEnabled } from "@/lib/feature-flags";

interface PandaFavoriteControlProps {
  stableId: string;
  slug: string;
  name: string;
  locale: "zh" | "en";
}

const copy = {
  zh: {
    add: (name: string) => `收藏${name}`,
    added: "已收藏",
    saved: (name: string) => `已收藏${name}。`,
    removed: (name: string) => `已取消收藏${name}。`,
    unavailable: "收藏暂时不可用，请稍后重试。",
    collections: "整理我的合集",
  },
  en: {
    add: (name: string) => `Favorite ${name}`,
    added: "Favorited",
    saved: (name: string) => `${name} is in your favorites.`,
    removed: (name: string) => `${name} was removed from your favorites.`,
    unavailable: "Favorites are temporarily unavailable. Please try again.",
    collections: "Organize collections",
  },
} as const;

export function PandaFavoriteControl({
  stableId,
  slug,
  name,
  locale,
}: PandaFavoriteControlProps) {
  const engagementEnabled = isEngagementUiEnabled();
  const session = useFanSession(engagementEnabled);
  const favorites = useQuery({ ...favoritesQueryOptions, enabled: engagementEnabled && session.status === "ready" });
  const [feedback, setFeedback] = useState("");
  const t = copy[locale];
  const returnPath = `/${locale}/pandas/${slug}`;
  const collectionsPath = `/${locale}/me/collections` as Route;

  const toggle = useMutation(fanMutationOptions.setFavorite());
  const status = privateReadStatus(session.status, favorites);

  if (!engagementEnabled) return null;

  const favorited = favorites.data?.some((favorite) => favorite.pandaId === stableId) ?? false;
  const loading = status === "loading";
  const unavailable = status === "blocked" || status === "unavailable";
  const busy = toggle.isPending;
  const visibleLabel = favorited ? t.added : t.add(name);
  const message = feedback || (unavailable ? t.unavailable : "");

  function toggleFavorite() {
    if (status === "signed-out") {
      beginSignIn(returnPath);
      return;
    }
    setFeedback("");
    toggle.mutate({ pandaId: stableId, favorite: !favorited }, {
      onSuccess: (_result, { favorite }) => setFeedback(favorite ? t.saved(name) : t.removed(name)),
      onError: (error) => {
        if (!redirectedToSignIn(error, returnPath)) setFeedback(t.unavailable);
      },
    });
  }

  return (
    <div className="flex flex-col">
      <ToggleButton
        pressed={favorited}
        label={visibleLabel}
        accessibleContext={favorited ? name : undefined}
        accessibleContextSeparator={locale === "zh" ? "：" : ": "}
        disabled={busy || loading}
        aria-busy={busy || loading}
        onClick={toggleFavorite}
        icon={<PandaIcon name="bookmark" filled={favorited} />}
        className={`${page.quiet} disabled:cursor-wait disabled:opacity-65`}
      />
      {favorited ? (
        <Link
          className="inline-flex min-h-6 items-center self-start text-xs font-semibold underline underline-offset-4"
          href={collectionsPath}
        >
          {t.collections}
        </Link>
      ) : null}
      <StatusRegion
        message={message}
        className="text-xs leading-5"
      />
    </div>
  );
}
