/** Photos where the panda stands in front of its own name: the photo, and the panda in it once more, cut out. */
export interface HeroPhoto {
  photo: number;
  front: number;
  /** The dark colour the page goes on in below it. */
  ground: string;
  face: readonly [x: number, y: number, half: number];
  /** Who took it, and what else its licence asks to be said. */
  by: string;
}

export const HERO_SIZE = { width: 1170, height: 1740 } as const;
/** How far down the top of the head is in all of them. */
export const CROWN = 690;
/** The cut-out only goes down to here: the name is above it. */
export const HERO_FRONT = 960;

/** Made by scripts/hero-photos.py. */
export const HEROES: Readonly<Record<string, HeroPhoto>> = {
  "bai-yun": {
    photo: require("../../../assets/heroes/bai-yun.webp"),
    front: require("../../../assets/heroes/bai-yun-front.webp"),
    ground: "#3a402f",
    face: [0.5, 0.63, 0.378],
    by: "mliu92，Wikimedia Commons，CC BY-SA 2.0，背景改过",
  },
  "bao-bao": {
    photo: require("../../../assets/heroes/bao-bao.webp"),
    front: require("../../../assets/heroes/bao-bao-front.webp"),
    ground: "#294529",
    face: [0.5, 0.63, 0.378],
    by: "Amaury Laporte，Wikimedia Commons，CC BY 2.0，背景改过",
  },
  "bao-li": {
    photo: require("../../../assets/heroes/bao-li.webp"),
    front: require("../../../assets/heroes/bao-li-front.webp"),
    ground: "#3f3e29",
    face: [0.5, 0.63, 0.378],
    by: "Smithsonian's National Zoo and Conservation Biology Institute",
  },
  "bei-bei": {
    photo: require("../../../assets/heroes/bei-bei.webp"),
    front: require("../../../assets/heroes/bei-bei-front.webp"),
    ground: "#3c3f32",
    face: [0.5, 0.63, 0.378],
    by: "Ron Cogswell，Wikimedia Commons，CC BY 2.0，背景改过",
  },
  "fu-bao": {
    photo: require("../../../assets/heroes/fu-bao.webp"),
    front: require("../../../assets/heroes/fu-bao-front.webp"),
    ground: "#3f3e2e",
    face: [0.5, 0.564, 0.27],
    by: "Xue Chen / Xinhua",
  },
  "he-feng-shanghai-1028": {
    photo: require("../../../assets/heroes/he-feng-shanghai-1028.webp"),
    front: require("../../../assets/heroes/he-feng-shanghai-1028-front.webp"),
    ground: "#3e3f2b",
    face: [0.5, 0.63, 0.378],
    by: "《看熊猫》/ 读者报",
  },
  "he-hua-chengdu": {
    photo: require("../../../assets/heroes/he-hua-chengdu.webp"),
    front: require("../../../assets/heroes/he-hua-chengdu-front.webp"),
    ground: "#463b31",
    face: [0.5, 0.63, 0.378],
    by: "iPanda via Caixin Global",
  },
  "huanlili": {
    photo: require("../../../assets/heroes/huanlili.webp"),
    front: require("../../../assets/heroes/huanlili-front.webp"),
    ground: "#3a411f",
    face: [0.5, 0.63, 0.378],
    by: "ZooParc de Beauval",
  },
  "hui-bao": {
    photo: require("../../../assets/heroes/hui-bao.webp"),
    front: require("../../../assets/heroes/hui-bao-front.webp"),
    ground: "#364226",
    face: [0.5, 0.619, 0.36],
    by: "Samsung C&T / Everland",
  },
  "kai-kai-singapore": {
    photo: require("../../../assets/heroes/kai-kai-singapore.webp"),
    front: require("../../../assets/heroes/kai-kai-singapore-front.webp"),
    ground: "#3c3e3b",
    face: [0.5, 0.677, 0.29],
    by: "Actuall7，Wikimedia Commons，CC BY 4.0，背景改过",
  },
  "katyusha": {
    photo: require("../../../assets/heroes/katyusha.webp"),
    front: require("../../../assets/heroes/katyusha-front.webp"),
    ground: "#33403e",
    face: [0.5, 0.619, 0.36],
    by: "Xinhua",
  },
  "lan-yun-vienna": {
    photo: require("../../../assets/heroes/lan-yun-vienna.webp"),
    front: require("../../../assets/heroes/lan-yun-vienna-front.webp"),
    ground: "#334325",
    face: [0.5, 0.727, 0.28],
    by: "CCRCGP via ORF",
  },
  "le-bao": {
    photo: require("../../../assets/heroes/le-bao.webp"),
    front: require("../../../assets/heroes/le-bao-front.webp"),
    ground: "#413e1d",
    face: [0.5, 0.57, 0.28],
    by: "Samsung C&T / Everland",
  },
  "lei-lei": {
    photo: require("../../../assets/heroes/lei-lei.webp"),
    front: require("../../../assets/heroes/lei-lei-front.webp"),
    ground: "#3c402c",
    face: [0.5, 0.63, 0.378],
    by: "Tokyo Zoological Park Society / Ueno Zoo",
  },
  "lun-lun": {
    photo: require("../../../assets/heroes/lun-lun.webp"),
    front: require("../../../assets/heroes/lun-lun-front.webp"),
    ground: "#3d3e33",
    face: [0.5, 0.63, 0.378],
    by: "O01326，Wikimedia Commons，CC BY-SA 4.0，背景改过",
  },
  "mei-lan": {
    photo: require("../../../assets/heroes/mei-lan.webp"),
    front: require("../../../assets/heroes/mei-lan-front.webp"),
    ground: "#314423",
    face: [0.5, 0.63, 0.378],
    by: "Rob，Wikimedia Commons，CC BY 2.0，背景改过",
  },
  "mei-xiang": {
    photo: require("../../../assets/heroes/mei-xiang.webp"),
    front: require("../../../assets/heroes/mei-xiang-front.webp"),
    ground: "#334322",
    face: [0.5, 0.564, 0.27],
    by: "angela n.，Wikimedia Commons，CC BY 2.0，背景改过",
  },
  "meng-lan": {
    photo: require("../../../assets/heroes/meng-lan.webp"),
    front: require("../../../assets/heroes/meng-lan-front.webp"),
    ground: "#413e2b",
    face: [0.5, 0.582, 0.3],
    by: "Han Haidan / China News Service",
  },
  "nian-nian-yangzhou-expo-2018": {
    photo: require("../../../assets/heroes/nian-nian-yangzhou-expo-2018.webp"),
    front: require("../../../assets/heroes/nian-nian-yangzhou-expo-2018-front.webp"),
    ground: "#473a2f",
    face: [0.5, 0.63, 0.378],
    by: "仪征市融媒体中心 / 看熊猫杂志",
  },
  "qi-cheng-fuzhou": {
    photo: require("../../../assets/heroes/qi-cheng-fuzhou.webp"),
    front: require("../../../assets/heroes/qi-cheng-fuzhou-front.webp"),
    ground: "#433d24",
    face: [0.5, 0.557, 0.26],
    by: "Fuzhou Panda World via Fuzhou News",
  },
  "qing-bao": {
    photo: require("../../../assets/heroes/qing-bao.webp"),
    front: require("../../../assets/heroes/qing-bao-front.webp"),
    ground: "#373f3f",
    face: [0.5, 0.63, 0.378],
    by: "CCRCGP via Xinhua",
  },
  "qizai-qinling": {
    photo: require("../../../assets/heroes/qizai-qinling.webp"),
    front: require("../../../assets/heroes/qizai-qinling-front.webp"),
    ground: "#393f39",
    face: [0.5, 0.63, 0.378],
    by: "Xinhua",
  },
  "rauhin-shirahama": {
    photo: require("../../../assets/heroes/rauhin-shirahama.webp"),
    front: require("../../../assets/heroes/rauhin-shirahama-front.webp"),
    ground: "#303f4a",
    face: [0.5, 0.557, 0.26],
    by: "Adventure World via るるぶ",
  },
  "ri-ri": {
    photo: require("../../../assets/heroes/ri-ri.webp"),
    front: require("../../../assets/heroes/ri-ri-front.webp"),
    ground: "#34422c",
    face: [0.5, 0.63, 0.378],
    by: "Tokyo Zoological Park Society / Ueno Zoo",
  },
  "rui-bao": {
    photo: require("../../../assets/heroes/rui-bao.webp"),
    front: require("../../../assets/heroes/rui-bao-front.webp"),
    ground: "#2a452b",
    face: [0.5, 0.63, 0.378],
    by: "Samsung C&T / Everland",
  },
  "saihin-shirahama": {
    photo: require("../../../assets/heroes/saihin-shirahama.webp"),
    front: require("../../../assets/heroes/saihin-shirahama-front.webp"),
    ground: "#36421f",
    face: [0.5, 0.607, 0.34],
    by: "Adventure World via るるぶ",
  },
  "shin-shin": {
    photo: require("../../../assets/heroes/shin-shin.webp"),
    front: require("../../../assets/heroes/shin-shin-front.webp"),
    ground: "#39421d",
    face: [0.5, 0.63, 0.378],
    by: "江戸村のとくぞう，Wikimedia Commons，CC BY-SA 4.0，背景改过",
  },
  "tai-shan": {
    photo: require("../../../assets/heroes/tai-shan.webp"),
    front: require("../../../assets/heroes/tai-shan-front.webp"),
    ground: "#374130",
    face: [0.5, 0.682, 0.33],
    by: "Pandora_60，Wikimedia Commons，CC BY-SA 2.0，背景改过",
  },
  "tian-tian": {
    photo: require("../../../assets/heroes/tian-tian.webp"),
    front: require("../../../assets/heroes/tian-tian-front.webp"),
    ground: "#3f3f27",
    face: [0.5, 0.601, 0.33],
    by: "O01326，Wikimedia Commons，CC BY-SA 4.0，背景改过",
  },
  "wang-wang": {
    photo: require("../../../assets/heroes/wang-wang.webp"),
    front: require("../../../assets/heroes/wang-wang-front.webp"),
    ground: "#354320",
    face: [0.5, 0.63, 0.378],
    by: "Manyman，Wikimedia Commons，CC BY-SA 3.0，背景改过",
  },
  "xiang-xiang": {
    photo: require("../../../assets/heroes/xiang-xiang.webp"),
    front: require("../../../assets/heroes/xiang-xiang-front.webp"),
    ground: "#3d3d40",
    face: [0.5, 0.63, 0.378],
    by: "Tokyo Zoological Park Society / Ueno Zoo",
  },
  "xiao-qi-ji": {
    photo: require("../../../assets/heroes/xiao-qi-ji.webp"),
    front: require("../../../assets/heroes/xiao-qi-ji-front.webp"),
    ground: "#294052",
    face: [0.5, 0.63, 0.378],
    by: "angela n.，Wikimedia Commons，CC BY 2.0，背景改过",
  },
  "xiao-xiao": {
    photo: require("../../../assets/heroes/xiao-xiao.webp"),
    front: require("../../../assets/heroes/xiao-xiao-front.webp"),
    ground: "#343b59",
    face: [0.5, 0.63, 0.378],
    by: "Tokyo Zoological Park Society / Ueno Zoo",
  },
  "xin-bao": {
    photo: require("../../../assets/heroes/xin-bao.webp"),
    front: require("../../../assets/heroes/xin-bao-front.webp"),
    ground: "#304424",
    face: [0.5, 0.63, 0.378],
    by: "San Diego Zoo Wildlife Alliance",
  },
  "xing-hui": {
    photo: require("../../../assets/heroes/xing-hui.webp"),
    front: require("../../../assets/heroes/xing-hui-front.webp"),
    ground: "#3f3e2a",
    face: [0.5, 0.63, 0.378],
    by: "Pairi Daiza",
  },
  "xing-qiu": {
    photo: require("../../../assets/heroes/xing-qiu.webp"),
    front: require("../../../assets/heroes/xing-qiu-front.webp"),
    ground: "#3a4029",
    face: [0.5, 0.588, 0.31],
    by: "Adelaide Zoo / Zoos SA",
  },
  "xiu-qiu-youyou-mother": {
    photo: require("../../../assets/heroes/xiu-qiu-youyou-mother.webp"),
    front: require("../../../assets/heroes/xiu-qiu-youyou-mother-front.webp"),
    ground: "#413e23",
    face: [0.5, 0.63, 0.378],
    by: "读者报 / 看熊猫",
  },
  "yang-guang": {
    photo: require("../../../assets/heroes/yang-guang.webp"),
    front: require("../../../assets/heroes/yang-guang-front.webp"),
    ground: "#3d401a",
    face: [0.5, 0.63, 0.378],
    by: "Edinburgh Zoo / RZSS",
  },
  "yuan-yuan-1294": {
    photo: require("../../../assets/heroes/yuan-yuan-1294.webp"),
    front: require("../../../assets/heroes/yuan-yuan-1294-front.webp"),
    ground: "#274344",
    face: [0.5, 0.63, 0.378],
    by: "华声在线 / 新湖南",
  },
  "yun-zi": {
    photo: require("../../../assets/heroes/yun-zi.webp"),
    front: require("../../../assets/heroes/yun-zi-front.webp"),
    ground: "#3b402b",
    face: [0.5, 0.63, 0.378],
    by: "Mike Lee，Wikimedia Commons，CC BY 3.0，背景改过",
  },
  "zhen-zhen": {
    photo: require("../../../assets/heroes/zhen-zhen.webp"),
    front: require("../../../assets/heroes/zhen-zhen-front.webp"),
    ground: "#344322",
    face: [0.5, 0.63, 0.378],
    by: "San Diego Zoo Wildlife Alliance",
  },
  "zhu-yu-madrid": {
    photo: require("../../../assets/heroes/zhu-yu-madrid.webp"),
    front: require("../../../assets/heroes/zhu-yu-madrid-front.webp"),
    ground: "#354227",
    face: [0.5, 0.63, 0.378],
    by: "CMG",
  },
};
