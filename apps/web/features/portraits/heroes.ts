import type { PublicLocale } from "@/lib/locales";

/** Photos where the panda stands in front of a big word: public/heroes holds each one, and the panda cut out of it once more. */
interface HeroPhoto {
  /** The dark colour the page goes on in beside it. */
  ground: string;
  /** Who took it, and what else its licence asks to be said. */
  by: string;
}

/** The same photos as in the app (apps/mobile/src/features/portraits/heroes.ts), of the pandas that open a page here. */
export const HEROES: Readonly<Record<string, HeroPhoto>> = {
  "an-an-hk-2019": { ground: "#423a41", by: "Eugene Lee / SCMP" },
  "bao-li": { ground: "#3f3e29", by: "Smithsonian's National Zoo and Conservation Biology Institute" },
  "bao-yuan-urumqi": { ground: "#413d32", by: "China Daily" },
  "chen-xing-malaysia": { ground: "#32422f", by: "Chong Voon Chung / Xinhua" },
  "fu-bao": { ground: "#3f3e2e", by: "Xue Chen / Xinhua" },
  "fu-shuang-atlanta": { ground: "#344321", by: "AP" },
  "he-hua-chengdu": { ground: "#463b31", by: "iPanda via Caixin Global" },
  "hua-meng-meng-wuhan-2019": { ground: "#2f4045", by: "Du Zixuan / Xinhua" },
  "huanlili": { ground: "#3a411f", by: "ZooParc de Beauval" },
  "hui-bao": { ground: "#364226", by: "Samsung C&T / Everland" },
  "kai-kai-singapore": { ground: "#3c3e3b", by: "Actuall7，Wikimedia Commons，CC BY 4.0，背景改过" },
  "katyusha": { ground: "#33403e", by: "Xinhua" },
  "lan-yun-vienna": { ground: "#334325", by: "CCRCGP via ORF" },
  "le-bao": { ground: "#413e1d", by: "Samsung C&T / Everland" },
  "mei-xiang": { ground: "#334322", by: "angela n.，Wikimedia Commons，CC BY 2.0，背景改过" },
  "meng-lan": { ground: "#413e2b", by: "Han Haidan / China News Service" },
  "nian-nian-yangzhou-expo-2018": { ground: "#473a2f", by: "仪征市融媒体中心 / 看熊猫杂志" },
  "qi-cheng-fuzhou": { ground: "#433d24", by: "Fuzhou Panda World via Fuzhou News" },
  "qing-bao": { ground: "#373f3f", by: "CCRCGP via Xinhua" },
  "qizai-qinling": { ground: "#393f39", by: "Xinhua" },
  "rui-bao": { ground: "#2a452b", by: "Samsung C&T / Everland" },
  "xiang-xiang": { ground: "#3d3d40", by: "Tokyo Zoological Park Society / Ueno Zoo" },
  "xin-bao": { ground: "#304424", by: "San Diego Zoo Wildlife Alliance" },
  "xing-hui": { ground: "#3f3e2a", by: "Pairi Daiza" },
  "xing-qiu": { ground: "#3a4029", by: "Adelaide Zoo / Zoos SA" },
  "you-you-madrid": { ground: "#314232", by: "Guangzhou Zoo via Newsgd" },
  "yuan-yuan-1294": { ground: "#274344", by: "华声在线 / 新湖南" },
  "zhi-shi": { ground: "#3c3e35", by: "赵宇航 / 中新社" },
  "zhu-yu-madrid": { ground: "#354227", by: "CMG" },
};

/** The one that opens the page of a place where several of them live. */
const FIRST = ["he-hua-chengdu", "fu-bao", "xiang-xiang", "hui-bao", "bao-li"];

export function heroAmong(slugs: readonly string[]): string | null {
  return FIRST.find((slug) => slugs.includes(slug)) ?? slugs.find((slug) => slug in HEROES) ?? null;
}

export const heroCredit = (slug: string, locale: PublicLocale): string => creditIn(HEROES[slug]!.by, locale);

/** The names of those who took a photo stay as they are; what is said of its licence is translated. */
export function creditIn(by: string, locale: PublicLocale): string {
  return locale === "zh" ? by : by.replace("背景改过", "background changed").replaceAll("，", ", ");
}
