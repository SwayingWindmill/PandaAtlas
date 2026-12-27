import { skipToken, useQuery } from "@tanstack/react-query";

import { ON_PHOTO } from "@/design/colors";
import type { Panda } from "@/features/roster/roster";
import { coverCreditQueryKey, pandaCoverQueryOptions } from "@/lib/covers";

import { FACES, type FaceAt } from "./faces";
import { HEROES, HERO_SIZE } from "./heroes";
import { LOOKS } from "./looks";

/** Whose photo is shown. */
export type Shown = Pick<Panda, "id" | "slug" | "name">;

/** What is known of a photo before it is there. */
export interface Shot {
  source: string | number;
  blur?: { thumbhash: string };
  /** The dark colour a page goes on in below it. */
  ground: string;
  size: { width: number; height: number } | null;
  face: FaceAt | null;
}

const keyOf = (url: string) => url.slice(url.lastIndexOf("/") + 1).slice(0, 10);

function coverShot(slug: string, url: string): Shot {
  const key = keyOf(url);
  const look = LOOKS[key];
  const known = FACES[slug];
  return {
    source: url,
    blur: look && { thumbhash: look[0] },
    ground: look?.[1] ?? ON_PHOTO.ground,
    size: look ? { width: look[2], height: look[3] } : null,
    // Read off one photo: another cover has its face somewhere else.
    face: known?.photo === key ? known.at : null,
  };
}

/** The cover photo of a panda: undefined while it is asked for, null where there is none. */
export function useCover({ id, slug }: Pick<Shown, "id" | "slug">): Shot | null | undefined {
  const { data: url, isError } = useQuery(pandaCoverQueryOptions(id));
  return url ? coverShot(slug, url) : url === null || isError ? null : undefined;
}

/** The photo that comes closest to a panda's face: the one it has in the app, or its cover. */
export function useClosest(panda: Pick<Shown, "id" | "slug">): Shot | null | undefined {
  const cover = useCover(panda);
  const hero = HEROES[panda.slug];
  return hero ? { source: hero.photo, ground: hero.ground, size: HERO_SIZE, face: hero.face } : cover;
}

/** Who took the photo of a panda that is shown large. */
export function useCredit({ id, slug }: Pick<Shown, "id" | "slug">, cover = false): string | null {
  const { data: credit } = useQuery<string | null>({ queryKey: coverCreditQueryKey(id), queryFn: skipToken });
  return (cover ? undefined : HEROES[slug]?.by) ?? credit ?? null;
}
