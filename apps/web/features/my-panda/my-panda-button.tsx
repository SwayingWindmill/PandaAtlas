"use client";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { saveMyPanda, useMyPanda, type MyPanda } from "@/lib/my-panda/my-panda-store";
import type { PublicLocale } from "@/lib/locales";

const copy = {
  zh: { choose: "设为我的熊猫", chosen: "我的熊猫" },
  en: { choose: "Make this my panda", chosen: "My panda" },
} as const;

export function MyPandaButton({ locale, panda }: { locale: PublicLocale; panda: MyPanda }) {
  const chosen = useMyPanda()?.slug === panda.slug;
  const t = copy[locale];
  return (
    <button
      type="button"
      aria-disabled={chosen}
      onClick={() => {
        if (!chosen) saveMyPanda(panda);
      }}
      className={`${page.primary} aria-disabled:cursor-default aria-disabled:bg-[var(--pa-color-highlight-soft)]`}
    >
      <PandaIcon name="heart" filled={chosen} />
      <span aria-live="polite">{chosen ? t.chosen : t.choose}</span>
    </button>
  );
}
