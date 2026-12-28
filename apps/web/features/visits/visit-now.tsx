"use client";

import { localDay, localTime } from "@zhipanda/my-panda";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PublicLocale } from "@/lib/locales";
import { useNow } from "@/lib/my-panda/my-panda-store";
import { toggleWantedPlace, useWantedPlaces, type WantedPlace } from "@/lib/my-panda/wanted-places";

import { clockTime, doorAt, weekdayOf, type VisitHours } from "./opening-hours";
import { visitCopy } from "./visit-copy";

const DAY_MS = 86_400_000;

/** Whether the doors are open right now. Pages are cached, so only the browser can tell. */
export function DoorLine({ hours, timeZone, otherwise, locale }: { hours: VisitHours | null; timeZone: string | null; otherwise: string; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const now = useNow();
  if (!now || !hours || !timeZone) return otherwise;
  const today = localDay(now, timeZone);
  const door = doorAt(hours, today, localTime(now, timeZone));
  return door ? t.door(door, clockTime) : otherwise;
}

/** Said on the day some yards rest, and on the day before. */
export function RestLine({ hours, timeZone, locale }: { hours: VisitHours; timeZone: string; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const now = useNow();
  if (!now || !hours.restWeekday) return null;
  const today = localDay(now, timeZone);
  if (weekdayOf(today) === hours.restWeekday) return t.restToday(hours.restWeekday);
  return weekdayOf(today + DAY_MS) === hours.restWeekday ? t.restTomorrow(hours.restWeekday) : null;
}

export function WantButton({ place, locale }: { place: WantedPlace; locale: PublicLocale }) {
  const t = visitCopy[locale];
  const wanted = useWantedPlaces().some((item) => item.slug === place.slug);
  return (
    <button type="button" className={page.primary} aria-pressed={wanted} onClick={() => toggleWantedPlace(place)}>
      <PandaIcon name={wanted ? "check" : "heart"} />{wanted ? t.wanted : t.want}
    </button>
  );
}
