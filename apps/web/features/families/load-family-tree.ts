import "server-only";

import { faceFocus, photoGround } from "@zhipanda/my-panda/photos";

import { loadIndexFaces } from "@/features/panda-index/load-index-faces";
import { loadV2PublicPandaList } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";

import type { FamilyPanda, ParentLink } from "./family-tree";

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
  const related = new Set(links.flatMap((link) => [link.childId, link.parentId]));
  const members = published.filter((panda) => related.has(panda.id));
  const faces = await loadIndexFaces(members);
  const at = new Map(members.map((panda, index) => [panda.id, index]));
  const parents = new Map<string, ParentLink>();
  // Being somebody's father says it too.
  const sexOf = new Map<string, "male" | "female">();
  for (const link of links) {
    const parent = at.get(link.parentId);
    if (parent !== undefined) parents.set(`${link.childId}:${link.parentRole}`, { at: parent, sure: link.status !== "tentative" });
    if (link.status !== "tentative") sexOf.set(link.parentId, link.parentRole === "father" ? "male" : "female");
  }

  return {
    pandas: members.map((panda) => {
      const face = faces.get(panda.id);
      const photo = face?.photo ?? null;
      const [name, alias] = locale === "zh" ? [panda.name_zh, panda.name_en] : [panda.name_en ?? panda.name_zh, panda.name_zh];
      return {
        slug: panda.slug,
        name,
        alias: alias === name ? null : alias,
        sex: panda.gender === "unknown" ? sexOf.get(panda.id) ?? panda.gender : panda.gender,
        born: panda.birth_date,
        gone: panda.status === "deceased",
        photo,
        focus: face?.focus ?? (photo ? faceFocus(panda.slug, photo) : null),
        ground: photo ? photoGround(photo) : null,
        father: parents.get(`${panda.id}:father`) ?? null,
        mother: parents.get(`${panda.id}:mother`) ?? null,
      };
    }),
    slugOf: new Map(members.flatMap((panda) => [panda.id, panda.slug, ...panda.legacy_slugs].map((reference) => [reference, panda.slug]))),
    credits: new Map(members.flatMap((panda) => {
      const credit = faces.get(panda.id)?.credit;
      return credit ? [[panda.slug, credit]] : [];
    })),
  };
}
