import type { PublicLocale } from "@/lib/locales";

/** What fans call a place, and the one word that marks it on a map. */
type PlaceWords = readonly [name: string, mark: string];

const WORDS: Readonly<Record<string, Record<PublicLocale, PlaceWords>>> = {
  "adelaide-zoo": { zh: ["阿德莱德动物园", "阿德莱德"], en: ["Adelaide Zoo", "Adelaide"] },
  "beijing-zoo": { zh: ["北京动物园", "北京"], en: ["Beijing Zoo", "Beijing"] },
  "berlin-zoo": { zh: ["柏林动物园", "柏林"], en: ["Zoo Berlin", "Berlin"] },
  "ccrcgp-bifengxia-base": { zh: ["碧峰峡基地", "碧峰峡"], en: ["Bifengxia Base", "Bifengxia"] },
  "ccrcgp-dujiangyan-base": { zh: ["都江堰基地", "都江堰"], en: ["Dujiangyan Base", "Dujiangyan"] },
  "ccrcgp-mianyang-base": { zh: ["绵阳基地", "绵阳"], en: ["Mianyang Base", "Mianyang"] },
  "ccrcgp-wolong-shenshuping-base": { zh: ["神树坪基地", "神树坪"], en: ["Shenshuping Base", "Shenshuping"] },
  "chengdu-panda-valley": { zh: ["熊猫谷", "熊猫谷"], en: ["Panda Valley", "Panda Valley"] },
  "chengdu-research-base": { zh: ["成都基地", "成都"], en: ["Chengdu Panda Base", "Chengdu"] },
  "chimelong-safari-park": { zh: ["长隆野生动物世界", "长隆"], en: ["Chimelong Safari Park", "Chimelong"] },
  "chongqing-zoo": { zh: ["重庆动物园", "重庆"], en: ["Chongqing Zoo", "Chongqing"] },
  "dalian-forest-zoo": { zh: ["大连森林动物园", "大连"], en: ["Dalian Forest Zoo", "Dalian"] },
  "everland": { zh: ["爱宝乐园", "首尔"], en: ["Everland", "Seoul"] },
  "fuzhou-panda-world": { zh: ["福州熊猫世界", "福州"], en: ["Fuzhou Panda World", "Fuzhou"] },
  "guangzhou-zoo": { zh: ["广州动物园", "广州"], en: ["Guangzhou Zoo", "Guangzhou"] },
  "hangzhou-zoo": { zh: ["杭州动物园", "杭州"], en: ["Hangzhou Zoo", "Hangzhou"] },
  "moscow-zoo": { zh: ["莫斯科动物园", "莫斯科"], en: ["Moscow Zoo", "Moscow"] },
  "nanjing-hongshan-zoo": { zh: ["南京红山动物园", "南京"], en: ["Hongshan Forest Zoo", "Nanjing"] },
  "ocean-park-hong-kong": { zh: ["香港海洋公园", "香港"], en: ["Ocean Park Hong Kong", "Hong Kong"] },
  "ouwehands-dierenpark": { zh: ["欧维汉动物园", "雷嫩"], en: ["Ouwehands Dierenpark", "Rhenen"] },
  "pairi-daiza": { zh: ["天堂公园", "天堂公园"], en: ["Pairi Daiza", "Pairi Daiza"] },
  "qinling-four-treasures-park": { zh: ["秦岭四宝公园", "西安"], en: ["Qinling Four Treasures Park", "Xi'an"] },
  "river-wonders": { zh: ["新加坡河川生态园", "新加坡"], en: ["River Wonders", "Singapore"] },
  "san-diego-zoo": { zh: ["圣地亚哥动物园", "圣地亚哥"], en: ["San Diego Zoo", "San Diego"] },
  "shanghai-wild-animal-park": { zh: ["上海野生动物园", "上海"], en: ["Shanghai Wild Animal Park", "Shanghai"] },
  "smithsonian-national-zoo": { zh: ["华盛顿国家动物园", "华盛顿"], en: ["Smithsonian's National Zoo", "Washington"] },
  "sun-island-panda-pavilion": { zh: ["太阳岛熊猫馆", "哈尔滨"], en: ["Sun Island Panda Pavilion", "Harbin"] },
  "taipei-zoo": { zh: ["台北动物园", "台北"], en: ["Taipei Zoo", "Taipei"] },
  "tiergarten-schonbrunn": { zh: ["美泉宫动物园", "维也纳"], en: ["Schönbrunn Zoo", "Vienna"] },
  "ueno-zoo": { zh: ["上野动物园", "东京"], en: ["Ueno Zoo", "Tokyo"] },
  "urumqi-water-park-panda-pavilion": { zh: ["乌鲁木齐水上乐园", "乌鲁木齐"], en: ["Urumqi Water Park", "Urumqi"] },
  "wuhan-zoo": { zh: ["武汉动物园", "武汉"], en: ["Wuhan Zoo", "Wuhan"] },
  "wuxi-zoo": { zh: ["无锡动物园", "无锡"], en: ["Wuxi Zoo", "Wuxi"] },
  "yangzhou-expo-park": { zh: ["扬州世博园", "扬州"], en: ["Yangzhou Expo Park", "Yangzhou"] },
  "yueyang-giant-panda-garden": { zh: ["岳阳熊猫苑", "岳阳"], en: ["Yueyang Panda Garden", "Yueyang"] },
  "zoo-aquarium-madrid": { zh: ["马德里动物园", "马德里"], en: ["Zoo Aquarium de Madrid", "Madrid"] },
  "zoo-atlanta": { zh: ["亚特兰大动物园", "亚特兰大"], en: ["Zoo Atlanta", "Atlanta"] },
  "zoo-negara": { zh: ["马来西亚国家动物园", "吉隆坡"], en: ["Zoo Negara", "Kuala Lumpur"] },
  "zooparc-de-beauval": { zh: ["博瓦勒动物园", "博瓦勒"], en: ["ZooParc de Beauval", "Beauval"] },
};

/** A place without words of its own goes by its published name. */
export function placeWords(slug: string, published: string, locale: PublicLocale): { name: string; mark: string } {
  const [name, mark] = WORDS[slug]?.[locale] ?? [published, published];
  return { name, mark };
}
