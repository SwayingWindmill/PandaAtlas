import type { components } from "@zhipanda/api-client";

export type V2Panda = components["schemas"]["PublicPandaSummaryDto"];
export type V2Place = components["schemas"]["PublicPlaceSummaryDto"];
export type V2Residency = components["schemas"]["PublicResidencySummaryDto"];
export type V2Lineage = components["schemas"]["PublicLineageSummaryDto"];
export type V2Media = components["schemas"]["PublicMediaSummaryDto"];

export type Locale = "zh" | "en";
export type PandaSex = "male" | "female" | "unknown";
export type PandaStatus = "alive" | "deceased" | "unknown";

/** How sure the record is. Only what is not settled gets a mark. */
export type Doubt = "provisional" | "disputed" | null;

const ZH_LANGUAGE_TAGS: ReadonlySet<string> = new Set(["zh", "zh-CN", "zh-Hans", "zh-Hant"]);
const EN_LANGUAGE_TAGS: ReadonlySet<string> = new Set(["en", "en-US", "en-GB"]);

export const BIRTH_DATE_FIELD_KEYS: ReadonlySet<string> = new Set(["identity.birth_date", "birth_date"]);
const SEX_FIELD_KEYS: ReadonlySet<string> = new Set(["identity.sex", "sex"]);
const LIFE_STATUS_FIELD_KEYS: ReadonlySet<string> = new Set(["life_status", "identity.life_status", "status"]);
const DEATH_DATE_FIELD_KEYS: ReadonlySet<string> = new Set(["identity.death_date", "death_date"]);

function factFor(panda: V2Panda, fieldKeys: ReadonlySet<string>) {
  return panda.facts.find((fact) => fieldKeys.has(fact.fieldKey));
}

export function textFact(panda: V2Panda, fieldKeys: ReadonlySet<string>): string | null {
  const value = factFor(panda, fieldKeys)?.value;
  return typeof value === "string" && value.trim() ? value : null;
}

const HAN = /[\u3400-\u9fff]/u;

/** Some names and facts are written "Latin / 中文". Gives the half that reads in this language. */
export function textInLocale(text: string, locale: Locale): string | null {
  // A remark in brackets can hold a "/" of its own: "Ya Guang / 娅光 (Ya Ya / 娅娅 lineage)".
  const parts = text.replace(/\s*\([^()]*(?:\s\/\s[^()]*\)|$)/gu, "").split(/\s+\/\s+/u).map((part) => part.trim()).filter(Boolean);
  return parts.find((part) => HAN.test(part) === (locale === "zh")) ?? null;
}

/** A parent whose own name nobody recorded is stored as "爱乐父系依赖节点"; people say "爱乐的爸爸". */
export function readableName(value: string): string {
  return value.replace(/父系依赖节点$/u, "的爸爸").replace(/母系依赖节点$/u, "的妈妈");
}

export function primaryName(panda: V2Panda, locale: Locale): string | null {
  const languageMatches = locale === "zh" ? ZH_LANGUAGE_TAGS : EN_LANGUAGE_TAGS;
  let fallback: string | null = null;
  for (const name of panda.names) {
    if (!languageMatches.has(name.languageTag)) continue;
    if (name.isPrimary) return readableName(textInLocale(name.value, locale) ?? name.value);
    if (fallback === null) fallback = name.value;
  }
  return fallback;
}

export function pandaSex(panda: V2Panda): PandaSex {
  const value = textFact(panda, SEX_FIELD_KEYS)?.toLocaleLowerCase();
  if (value === "male" || value === "female") return value;
  return "unknown";
}

export function pandaStatus(panda: V2Panda): PandaStatus {
  const value = textFact(panda, LIFE_STATUS_FIELD_KEYS)?.toLocaleLowerCase();
  if (value === "alive" || value === "deceased" || value === "unknown") return value;
  return textFact(panda, DEATH_DATE_FIELD_KEYS) ? "deceased" : "unknown";
}

/** Where the panda lives now. A home with a known first day goes before one without. */
export function currentStay<T extends Pick<V2Residency, "startOn" | "endOn">>(stays: readonly T[]): T | null {
  const open = stays.filter((stay) => !stay.endOn);
  return open.find((stay) => stay.startOn) ?? open[0] ?? null;
}
