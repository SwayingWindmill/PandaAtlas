export type PandaSoundId =
  | "panda-twittering"
  | "bamboo-eating-long"
  | "bamboo-eating-short"
  | "memphis-ambient"
  | "cub-moscow-ambient";

export interface PandaSoundClip {
  id: PandaSoundId;
  title: string;
  license: string;
  artist: string;
  pageUrl: string;
  description: string;
  waveform: readonly number[];
}

export const PANDA_SOUND_CLIPS: readonly PandaSoundClip[] = [
  {
    id: "panda-twittering",
    title: "轻轻地叫",
    license: "Public domain",
    artist: "Myself (Wikimedia Commons)",
    pageUrl: "https://commons.wikimedia.org/wiki/File:Giant_panda_twittering.ogg",
    description: "又短又尖的几声，录了三秒。",
    waveform: [7, 13, 19, 11, 22, 16, 9, 20, 24, 14, 8, 17, 12, 6, 15, 21, 10, 14, 8, 12],
  },
  {
    id: "bamboo-eating-long",
    title: "啃竹子",
    license: "CC BY-SA 4.0",
    artist: "Pauloleong2002",
    pageUrl: "https://commons.wikimedia.org/wiki/File:Giant_panda_eating_bamboo.ogv",
    description: "剥开竹竿，一口一口咬碎。",
    waveform: [10, 18, 14, 23, 19, 12, 17, 24, 15, 21, 9, 16, 22, 13, 18, 11, 20, 14, 9, 15],
  },
  {
    id: "memphis-ambient",
    title: "孟菲斯动物园的一只，在吃东西",
    license: "CC BY 3.0",
    artist: "Thomas R Machnitzki",
    pageUrl: "https://commons.wikimedia.org/wiki/File:Memphis_Zoo_panda_2013-03-29.theora.ogv",
    description: "在室外，2013 年 3 月录的。",
    waveform: [6, 11, 16, 13, 18, 12, 15, 19, 11, 9, 14, 17, 12, 8, 13, 16, 10, 11, 7, 9],
  },
  {
    id: "bamboo-eating-short",
    title: "成都的一只，在啃竹子",
    license: "CC BY-SA 2.5 es",
    artist: "Wikimedia Commons",
    pageUrl: "https://commons.wikimedia.org/wiki/File:Chengdu-oso-panda-comiendo-v01.ogv",
    description: "离得很近，咬得很响。",
    waveform: [8, 15, 22, 17, 12, 20, 16, 10, 23, 18, 14, 19, 11, 15, 9, 17, 13, 10, 12, 8],
  },
  {
    id: "cub-moscow-ambient",
    title: "喀秋莎第一次见大家",
    license: "CC BY 3.0",
    artist: "中国新闻社",
    pageUrl: "https://commons.wikimedia.org/wiki/File:Russia%27s_first_giant_panda_cub_meets_public_in_Moscow.webm",
    description: "莫斯科动物园里，现场的声音。",
    waveform: [9, 14, 18, 16, 21, 13, 17, 22, 15, 19, 12, 16, 20, 14, 11, 18, 15, 12, 14, 10],
  },
];
