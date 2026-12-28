"use client";

import { MapPinCheck } from "lucide-react";

import type { PublicLocale } from "@/lib/locales";

import { useCheckin } from "./use-checkin";

interface PlaceCheckinControlProps {
  placeId: string;
  slug: string;
  locale: PublicLocale;
}

export function PlaceCheckinControl({ placeId, slug, locale }: PlaceCheckinControlProps) {
  const { enabled, checked, busy, failed, toggle } = useCheckin(placeId, `/${locale}/places/${slug}`);
  const zh = locale === "zh";
  if (!enabled) return null;

  return (
    <div className="mt-5 flex max-w-md flex-col gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={toggle}
        className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-xl bg-[var(--accent)] px-5 py-3 font-semibold text-white disabled:opacity-60"
      >
        <MapPinCheck className="h-4 w-4" aria-hidden="true" />
        {checked
          ? (zh ? "记错了，撤销今天的打卡" : "Undo today's check-in")
          : (zh ? "今天来这里打卡" : "Check in here today")}
      </button>
      <p className="text-sm leading-6 text-[var(--muted)]">
        {zh ? "打卡只记录你来过这个地点，不代表你见到了任何熊猫。" : "A check-in records a place visit only; it never means you saw a panda."}
      </p>
      <p className="text-sm" role="status">
        {failed
          ? (zh ? "打卡暂时不可用。" : "Check-ins are temporarily unavailable.")
          : checked ? (zh ? "今天来过，记好了。" : "You were here today, written down.") : null}
      </p>
    </div>
  );
}
