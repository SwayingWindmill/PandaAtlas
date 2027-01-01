import type { PublicLocale } from "@/lib/locales";

/** Photos where the panda stands in front of a big word: public/heroes holds each one, and the panda cut out of it once more. */
interface HeroPhoto {
  /** The dark colour the page goes on in beside it. */
  ground: string;
  /** Who took it, and what else its licence asks to be said. */
  by: string;
}

/** The same photos as in the app (apps/mobile/src/features/portraits/heroes.ts). */
export const HEROES: Readonly<Record<string, HeroPhoto>> = {
  "an-an-hk-2019": { ground: "#423a41", by: "Eugene Lee / SCMP" },
  "bai-yun": { ground: "#3a402f", by: "mliu92，Wikimedia Commons，CC BY-SA 2.0，背景改过" },
  "bao-bao": { ground: "#294529", by: "Amaury Laporte，Wikimedia Commons，CC BY 2.0，背景改过" },
  "bao-li": { ground: "#3f3e29", by: "Smithsonian's National Zoo and Conservation Biology Institute" },
  "bao-yuan-urumqi": { ground: "#413d32", by: "China Daily" },
  "bei-bei": { ground: "#3c3f32", by: "Ron Cogswell，Wikimedia Commons，CC BY 2.0，背景改过" },
  "chen-xing-malaysia": { ground: "#32422f", by: "Chong Voon Chung / Xinhua" },
  "fu-bao": { ground: "#3f3e2e", by: "Xue Chen / Xinhua" },
  "fu-shuang-atlanta": { ground: "#344321", by: "AP" },
  "he-feng-shanghai-1028": { ground: "#3e3f2b", by: "《看熊猫》/ 读者报" },
  "he-hua-chengdu": { ground: "#463b31", by: "iPanda via Caixin Global" },
  "hua-meng-meng-wuhan-2019": { ground: "#2f4045", by: "Du Zixuan / Xinhua" },
  "huanlili": { ground: "#3a411f", by: "ZooParc de Beauval" },
  "hui-bao": { ground: "#364226", by: "Samsung C&T / Everland" },
  "kai-kai-singapore": { ground: "#3c3e3b", by: "Actuall7，Wikimedia Commons，CC BY 4.0，背景改过" },
  "katyusha": { ground: "#33403e", by: "Xinhua" },
  "lan-yun-vienna": { ground: "#334325", by: "CCRCGP via ORF" },
  "le-bao": { ground: "#413e1d", by: "Samsung C&T / Everland" },
  "lei-lei": { ground: "#3c402c", by: "Tokyo Zoological Park Society / Ueno Zoo" },
  "lun-lun": { ground: "#3d3e33", by: "O01326，Wikimedia Commons，CC BY-SA 4.0，背景改过" },
  "mei-lan": { ground: "#314423", by: "Rob，Wikimedia Commons，CC BY 2.0，背景改过" },
  "mei-xiang": { ground: "#334322", by: "angela n.，Wikimedia Commons，CC BY 2.0，背景改过" },
  "meng-lan": { ground: "#413e2b", by: "Han Haidan / China News Service" },
  "nian-nian-yangzhou-expo-2018": { ground: "#473a2f", by: "仪征市融媒体中心 / 看熊猫杂志" },
  "qi-cheng-fuzhou": { ground: "#433d24", by: "Fuzhou Panda World via Fuzhou News" },
  "qing-bao": { ground: "#373f3f", by: "CCRCGP via Xinhua" },
  "qizai-qinling": { ground: "#393f39", by: "Xinhua" },
  "rauhin-shirahama": { ground: "#303f4a", by: "Adventure World via るるぶ" },
  "ri-ri": { ground: "#34422c", by: "Tokyo Zoological Park Society / Ueno Zoo" },
  "rui-bao": { ground: "#2a452b", by: "Samsung C&T / Everland" },
  "saihin-shirahama": { ground: "#36421f", by: "Adventure World via るるぶ" },
  "shin-shin": { ground: "#39421d", by: "江戸村のとくぞう，Wikimedia Commons，CC BY-SA 4.0，背景改过" },
  "tai-shan": { ground: "#374130", by: "Pandora_60，Wikimedia Commons，CC BY-SA 2.0，背景改过" },
  "tian-tian": { ground: "#3f3f27", by: "O01326，Wikimedia Commons，CC BY-SA 4.0，背景改过" },
  "wang-wang": { ground: "#354320", by: "Manyman，Wikimedia Commons，CC BY-SA 3.0，背景改过" },
  "xiang-xiang": { ground: "#3d3d40", by: "Tokyo Zoological Park Society / Ueno Zoo" },
  "xiao-qi-ji": { ground: "#294052", by: "angela n.，Wikimedia Commons，CC BY 2.0，背景改过" },
  "xiao-xiao": { ground: "#343b59", by: "Tokyo Zoological Park Society / Ueno Zoo" },
  "xin-bao": { ground: "#304424", by: "San Diego Zoo Wildlife Alliance" },
  "xing-hui": { ground: "#3f3e2a", by: "Pairi Daiza" },
  "xing-qiu": { ground: "#3a4029", by: "Adelaide Zoo / Zoos SA" },
  "xiu-qiu-youyou-mother": { ground: "#413e23", by: "读者报 / 看熊猫" },
  "yang-guang": { ground: "#3d401a", by: "Edinburgh Zoo / RZSS" },
  "you-you-madrid": { ground: "#314232", by: "Guangzhou Zoo via Newsgd" },
  "yuan-yuan-1294": { ground: "#274344", by: "华声在线 / 新湖南" },
  "yun-zi": { ground: "#3b402b", by: "Mike Lee，Wikimedia Commons，CC BY 3.0，背景改过" },
  "zhen-zhen": { ground: "#344322", by: "San Diego Zoo Wildlife Alliance" },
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
