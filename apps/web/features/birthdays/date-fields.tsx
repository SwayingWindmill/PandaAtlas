"use client";

import type { PublicLocale } from "@/lib/locales";

import { dateCopy } from "./birthday-copy";
import { dayKey, daysInMonth } from "./birthdays";

/** The month and the day, as two selects. The day follows a shorter month. */
export function DateFields({ locale, month, day, onPick }: { locale: PublicLocale; month: number; day: number; onPick: (key: string) => void }) {
  const t = dateCopy[locale];
  return (
    <>
      <select
        aria-label={t.month}
        value={month}
        onChange={(event) => {
          const nextMonth = Number(event.target.value);
          onPick(dayKey(nextMonth, Math.min(day, daysInMonth(nextMonth))));
        }}
      >
        {Array.from({ length: 12 }, (_, index) => <option key={index} value={index + 1}>{t.monthOption(index + 1)}</option>)}
      </select>
      <select aria-label={t.day} value={day} onChange={(event) => onPick(dayKey(month, Number(event.target.value)))}>
        {Array.from({ length: daysInMonth(month) }, (_, index) => <option key={index} value={index + 1}>{t.dayOption(index + 1)}</option>)}
      </select>
    </>
  );
}
