import "server-only";

import { connectFamily } from "@zhipanda/my-panda/family";
import { faceFocus, photoGround } from "@zhipanda/my-panda/photos";

import { loadIndexFaces } from "@/features/panda-index/load-index-faces";
import { loadV2PublicPandaList } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";

import type { FamilyPanda } from "./family-panda";

export interface FamilyTreeData {
  pandas: FamilyPanda[];
  /** Old slugs and IDs of the pandas in the tree, to the slug they have now. */
  slugOf: ReadonlyMap<string, string>;
  /** Who took each photo, by slug. */
  credits: ReadonlyMap<string, string>;
}

/** Every panda with a published parent or child, with its photo. */
export async function loadFamilyTree(locale: PublicLocale): Promise<FamilyTreeData> {
  const [{ pandas: published }, lineage] = await Promise.all([
    loadV2PublicPandaList(),
    settlePublicRead(createServerV2Client().GET("/api/v2/lineage")),
  ]);
  const links = requirePublicCollection(lineage).items;
  const members = connectFamily(published.map((panda) => ({ ...panda, sex: panda.gender })), links);
  const faces = await loadIndexFaces(members);

  return {
    pandas: members.map((panda) => {
      const face = faces.get(panda.id);
      const photo = face?.photo ?? null;
      const [name, alias] = locale === "zh" ? [panda.name_zh, panda.name_en] : [panda.name_en ?? panda.name_zh, panda.name_zh];
      return {
        slug: panda.slug,
        name,
        alias: alias === name ? null : alias,
        sex: panda.sex,
        born: panda.birth_date,
        gone: panda.status === "deceased",
        photo,
        focus: face?.focus ?? (photo ? faceFocus(panda.slug, photo) : null),
        ground: photo ? photoGround(photo) : null,
        father: panda.father,
        mother: panda.mother,
      };
    }),
    slugOf: new Map(members.flatMap((panda) => [panda.id, panda.slug, ...panda.legacy_slugs].map((reference) => [reference, panda.slug]))),
    credits: new Map(members.flatMap((panda) => {
      const credit = faces.get(panda.id)?.credit;
      return credit ? [[panda.slug, credit]] : [];
    })),
  };
}
