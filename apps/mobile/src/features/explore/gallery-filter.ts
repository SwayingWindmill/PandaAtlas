import type { PandaListItem } from "@/features/pandas/pandas";

/** Top verified star pandas that stand for the rest in a short row. */
export const STAR_STRIP_SLUGS = [
  "he-hua-chengdu",
  "meng-lan",
  "fu-bao",
  "xiang-xiang",
  "bao-li",
  "qing-bao",
  "he-ye-chengdu",
  "qizai-qinling",
  "ai-bao",
  "le-bao",
  "xiao-xiao",
  "lei-lei",
  "rui-bao",
  "hui-bao",
  "he-feng-vienna",
  "lan-yun-vienna",
  "an-an-hk-2019",
  "ke-ke-hk-2019",
  "ying-ying-hk",
  "le-le-hk",
  "yun-chuan",
  "xin-bao",
  "lun-lun",
  "yang-yang-atlanta",
  "yu-ai-chongqing-2022",
  "yu-ke-chongqing-2022",
] as const;

/** Well-known living pandas first, then popular ones, then any with a photo. */
export function pickStarStrip(
  pandas: readonly PandaListItem[],
  popular: readonly PandaListItem[] = [],
  limit = 10,
): PandaListItem[] {
  const bySlug = new Map(pandas.filter((panda) => !panda.deceased).map((panda) => [panda.slug, panda]));
  const picked: PandaListItem[] = [];
  const seen = new Set<string>();
  const add = (panda: PandaListItem | undefined) => {
    if (!panda || panda.deceased || seen.has(panda.id)) return;
    seen.add(panda.id);
    picked.push(panda);
  };

  for (const slug of STAR_STRIP_SLUGS) add(bySlug.get(slug));
  for (const panda of popular) add(panda);
  for (const panda of pandas) {
    if (picked.length >= limit) break;
    if (panda.hasFullBleedCover) add(panda);
  }
  for (const panda of pandas) {
    if (picked.length >= limit) break;
    add(panda);
  }
  return picked.slice(0, limit);
}
