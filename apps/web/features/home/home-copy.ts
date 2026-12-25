import type { PandaActivity } from "@/lib/my-panda/panda-day";

export const activityLabel: Record<"zh" | "en", Record<PandaActivity, string>> = {
  zh: { eating: "吃竹子", resting: "睡觉", playing: "闲逛" },
  en: { eating: "eating bamboo", resting: "asleep", playing: "wandering about" },
};

export function joinNames(names: readonly string[], locale: "zh" | "en"): string {
  if (locale === "zh") return names.join("、");
  return new Intl.ListFormat("en", { type: "conjunction" }).format(names);
}
