import type { BirthDetails, DatePrecision, LifeMoment, PandaProfile, Relation } from "./panda-profile.ts";
import type { Doubt, Locale } from "./panda-record.ts";
import { recordedHomeLine } from "./recorded-home.ts";

export const DOUBT_WORDS = {
  zh: { provisional: "待确认", disputed: "有争议" },
  en: { provisional: "Unconfirmed", disputed: "Disputed" },
} as const;

export const RELATION_WORDS: Record<Locale, Record<Relation, string>> = {
  zh: {
    father: "爸爸", mother: "妈妈", twin: "双胞胎",
    "elder-brother": "哥哥", "elder-sister": "姐姐", "younger-brother": "弟弟", "younger-sister": "妹妹",
    brother: "兄弟", sister: "姐妹", sibling: "兄弟姐妹",
    son: "儿子", daughter: "女儿", child: "孩子",
    "fathers-father": "爷爷", "fathers-mother": "奶奶", "mothers-father": "外公", "mothers-mother": "外婆",
  },
  en: {
    father: "Father", mother: "Mother", twin: "Twin",
    "elder-brother": "Older brother", "elder-sister": "Older sister", "younger-brother": "Younger brother", "younger-sister": "Younger sister",
    brother: "Brother", sister: "Sister", sibling: "Sibling",
    son: "Son", daughter: "Daughter", child: "Cub",
    "fathers-father": "Father's father", "fathers-mother": "Father's mother", "mothers-father": "Mother's father", "mothers-mother": "Mother's mother",
  },
};

const MOMENT_WORDS: Record<Locale, Record<LifeMoment["kind"], (place: string | null) => string>> = {
  zh: {
    birth: (place) => (place ? `在${place}出生` : "出生"),
    moved: (place) => `搬到${place}`,
    left: (place) => `离开${place}`,
    naming: () => "有了名字",
    debut: (place) => (place ? `在${place}第一次和大家见面` : "第一次和大家见面"),
    death: () => "离世",
    lives: (place) => `住在${place}`,
    recorded: (place) => `记录里住在${place}`,
  },
  en: {
    birth: (place) => (place ? `Born at ${place}` : "Born"),
    moved: (place) => `Moved to ${place}`,
    left: (place) => `Left ${place}`,
    naming: () => "Got a name",
    debut: (place) => (place ? `Met the public for the first time at ${place}` : "Met the public for the first time"),
    death: () => "Died",
    lives: (place) => `Lives at ${place}`,
    recorded: (place) => `Recorded at ${place}`,
  },
};

const words = {
  zh: {
    sex: { female: "雌性", male: "雄性", unknown: null },
    livesAt: (place: string) => `住在${place}`,
    livesIn: (country: string) => `在${country}，具体住处暂无记录`,
    noHome: "住在哪里暂无记录",
    meaning: (text: string) => `名字的意思是“${text}”`,
    nicknames: (names: string[]) => `也叫${names.join("、")}`,
    bornAtTime: (time: string) => `当地时间 ${time} 出生`,
    weight: (grams: number, about: boolean) => `体重${about ? "约" : ""} ${grams} 克`,
    length: (cm: number, about: boolean) => `身长${about ? "约" : ""} ${cm} 厘米`,
  },
  en: {
    sex: { female: "Female", male: "Male", unknown: null },
    livesAt: (place: string) => `Lives at ${place}`,
    livesIn: (country: string) => `In ${country}; the exact home is not on record`,
    noHome: "Its home is not on record",
    meaning: (text: string) => `The name means "${text}"`,
    nicknames: (names: string[]) => `Also called ${names.join(", ")}`,
    bornAtTime: (time: string) => `Born at ${time} local time`,
    weight: (grams: number, about: boolean) => `Weighed ${about ? "about " : ""}${grams} g`,
    length: (cm: number, about: boolean) => `${about ? "About " : ""}${cm} cm long`,
  },
} as const;

export function momentTitle(moment: LifeMoment, locale: Locale): string {
  return MOMENT_WORDS[locale][moment.kind](moment.place?.name ?? null);
}

export function birthLine(birth: BirthDetails, locale: Locale): string {
  const t = words[locale];
  return [
    birth.time ? t.bornAtTime(birth.time) : null,
    birth.weightGrams === null ? null : t.weight(birth.weightGrams, birth.approximate),
    birth.lengthCm === null ? null : t.length(birth.lengthCm, birth.approximate),
  ].filter(Boolean).join(locale === "zh" ? "，" : ". ");
}

/** A date as exact as the record is: "2020年7月4日", "2020年7月" or "2020年". */
export function dateLabel(date: string, precision: DatePrecision, locale: Locale, withYear = true): string {
  if (locale === "zh") {
    // Written out: Android answers in English when the phone is not set to Chinese.
    const [year, month, day] = date.split("-").map(Number);
    return `${withYear ? `${year}年` : ""}${precision === "year" ? "" : `${month ?? 1}月`}${precision === "day" ? `${day ?? 1}日` : ""}`;
  }
  return new Intl.DateTimeFormat("en", {
    year: withYear ? "numeric" : undefined,
    month: precision === "year" ? undefined : "long",
    day: precision === "day" ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${date.padEnd(10, "-01")}T00:00:00Z`));
}

/** Who the panda is, a sentence at a time. Each keeps its own doubt: a settled home says nothing about the sex. */
export function identityLines(profile: Omit<PandaProfile, "photos">, locale: Locale): Array<{ text: string; doubt: Doubt }> {
  const t = words[locale];
  const { home, lastRecord, nameMeaning } = profile;
  const homeLine = lastRecord ? recordedHomeLine(lastRecord, locale)
    : profile.status === "unknown" ? home && recordedHomeLine({ name: home.name, seenOn: null }, locale)
    : profile.status === "deceased" ? null
    : !home ? t.noHome : home.countryOnly ? t.livesIn(home.name) : t.livesAt(home.name);
  const lines: Array<[string | null, Doubt]> = [
    [t.sex[profile.sex], profile.sexDoubt],
    [homeLine, (home ?? lastRecord)?.doubt ?? null],
    [profile.nicknames.length ? t.nicknames(profile.nicknames) : null, null],
    [nameMeaning && t.meaning(nameMeaning.text), nameMeaning?.doubt ?? null],
  ];
  return lines.flatMap(([text, doubt]) => (text ? [{ text, doubt }] : []));
}
