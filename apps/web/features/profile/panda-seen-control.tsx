"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { StatusRegion } from "@/components/ui/status-region";
import { ToggleButton } from "@/components/ui/toggle-button";
import { fanMutationOptions, seenPandaQueryOptions } from "@/features/fan/api/queries";
import { beginSignIn, privateReadStatus, redirectedToSignIn, useFanSession } from "@/features/fan/api/session";
import { isEngagementUiEnabled } from "@/lib/feature-flags";

interface PandaSeenControlProps {
  stableId: string;
  slug: string;
  name: string;
  locale: "zh" | "en";
}

function localDate(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const copy = {
  zh: {
    add: (name: string) => `我见过${name}`,
    added: "已见过",
    saved: (name: string) => `已记录你见过${name}。`,
    removed: (name: string) => `已删除你见过${name}的记录。`,
    unavailable: "“见过熊猫”暂时不可用，请稍后重试。",
  },
  en: {
    add: (name: string) => `I've seen ${name}`,
    added: "Seen",
    saved: (name: string) => `Recorded that you've seen ${name}.`,
    removed: (name: string) => `Removed your seen record for ${name}.`,
    unavailable: "Seen-panda records are temporarily unavailable. Please try again.",
  },
} as const;

export function PandaSeenControl({ stableId, slug, name, locale }: PandaSeenControlProps) {
  const engagementEnabled = isEngagementUiEnabled();
  const session = useFanSession(engagementEnabled);
  const seenPanda = useQuery({ ...seenPandaQueryOptions(stableId), enabled: engagementEnabled && session.status === "ready" });
  const [feedback, setFeedback] = useState("");
  const t = copy[locale];
  const returnPath = `/${locale}/pandas/${slug}`;

  const save = useMutation(fanMutationOptions.saveSeenPanda());
  const remove = useMutation(fanMutationOptions.removeSeenPanda());
  const status = privateReadStatus(session.status, seenPanda);
  const failed = (error: Error) => {
    if (!redirectedToSignIn(error, returnPath)) setFeedback(t.unavailable);
  };

  if (!engagementEnabled) return null;

  const seen = seenPanda.data !== null && seenPanda.data !== undefined;
  const loading = status === "loading";
  const unavailable = status === "blocked" || status === "unavailable";
  const busy = save.isPending || remove.isPending;
  const visibleLabel = seen ? t.added : t.add(name);
  const message = feedback || (unavailable ? t.unavailable : "");

  function toggleSeen() {
    if (status === "signed-out") {
      beginSignIn(returnPath);
      return;
    }
    setFeedback("");
    if (seen) remove.mutate(stableId, { onSuccess: () => setFeedback(t.removed(name)), onError: failed });
    else save.mutate(
      { pandaId: stableId, record: { seenOn: localDate(), placeId: null, note: null } },
      { onSuccess: () => setFeedback(t.saved(name)), onError: failed },
    );
  }

  return (
    <div className="flex flex-col">
      <ToggleButton
        pressed={seen}
        label={visibleLabel}
        accessibleContext={seen ? name : undefined}
        accessibleContextSeparator={locale === "zh" ? "：" : ": "}
        disabled={busy || loading}
        aria-busy={busy || loading}
        onClick={toggleSeen}
        icon={<PandaIcon name={seen ? "check" : "eye"} />}
        className={`${page.quiet} disabled:cursor-wait disabled:opacity-65`}
      />
      <StatusRegion
        message={message}
        className="text-xs leading-5"
      />
    </div>
  );
}
