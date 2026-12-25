/** Where the face is in a photo, in percent, and how far to zoom in on it. */
export interface PhotoFocus {
  x: number;
  y: number;
  zoom: number;
}

export interface HomePick {
  slug: string;
  /** The city of the place named here. It is dropped once the panda is published as living elsewhere. */
  placeSlug: string;
  city: Record<"zh" | "en", string>;
  /** Where the face is in the photo named here, so the crops keep it in frame. */
  focus: PhotoFocus;
  /** A dark tone taken from the photo; white text on it passes AA. */
  ground: string;
  /** A gallery photo to show when the cover hides the face. */
  photoId?: string;
}

// Eight well-known living pandas in four time zones, so someone is almost always awake.
export const HOME_PICKS: readonly HomePick[] = [
  { slug: "fu-bao", placeSlug: "ccrcgp-wolong-shenshuping-base", city: { zh: "卧龙", en: "Wolong" }, focus: { x: 23, y: 48, zoom: 2.3 }, ground: "#3d4a57", photoId: "cffc5b69-9a3d-586a-aba1-48704acc5cf2" },
  { slug: "he-hua-chengdu", placeSlug: "chengdu-research-base", city: { zh: "成都", en: "Chengdu" }, focus: { x: 30, y: 32, zoom: 1.35 }, ground: "#5a3a2e" },
  { slug: "meng-lan", placeSlug: "beijing-zoo", city: { zh: "北京", en: "Beijing" }, focus: { x: 47, y: 26, zoom: 2.3 }, ground: "#3f5a45" },
  { slug: "xiang-xiang", placeSlug: "ccrcgp-bifengxia-base", city: { zh: "雅安", en: "Ya'an" }, focus: { x: 55, y: 11, zoom: 2 }, ground: "#5e4e3a" },
  { slug: "bao-li", placeSlug: "smithsonian-national-zoo", city: { zh: "华盛顿", en: "Washington" }, focus: { x: 54, y: 15, zoom: 3.2 }, ground: "#2f3d4f" },
  { slug: "xing-qiu", placeSlug: "adelaide-zoo", city: { zh: "阿德莱德", en: "Adelaide" }, focus: { x: 42, y: 50, zoom: 1.4 }, ground: "#44542c" },
  { slug: "katyusha", placeSlug: "moscow-zoo", city: { zh: "莫斯科", en: "Moscow" }, focus: { x: 66, y: 42, zoom: 1.7 }, ground: "#1f5a63" },
  { slug: "mei-xiang", placeSlug: "ccrcgp-dujiangyan-base", city: { zh: "都江堰", en: "Dujiangyan" }, focus: { x: 12, y: 38, zoom: 2.1 }, ground: "#5b4a2a" },
];
