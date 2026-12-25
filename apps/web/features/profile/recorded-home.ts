import type { Doubt } from "@/components/ui/doubt-mark";
import type { PublicLocale } from "@/lib/locales";
import { textInLocale, type V2Panda, type V2Place } from "@/features/public-content/public-v2-hydration";

/** Where somebody last wrote down that a panda lives. It has no first day, so it is not a home with a stay of its own. */
export interface RecordedHome {
  slug: string | null;
  name: string;
  /** The day of the record, "2026-04-24", "2026-04" or "2026". */
  seenOn: string | null;
  doubt: Doubt;
}

const LOCATION_KEY = /^local\.(?:current_location|current_residency|current_holder|observed_location|observed_residence|current_observed_residence)(?:_|$)/u;
/** A hint that nobody has checked is not a record. */
const UNCHECKED_KEY = /_(?:lead|precision)(?:_|$)/u;
const DATE_KEYS = ["observed_date", "observation_date", "as_of", "date"];
const NAME_KEYS = ["facility", "current_location", "holder", "location"];

/** Published places under the other names that records use for them. */
const PLACE_ALIASES: Readonly<Record<string, string>> = {
  "ccrcgp ya'an base": "ccrcgp-bifengxia-base",
  "ccrcgp du jiang yan base": "ccrcgp-dujiangyan-base",
  "ccrcgp wolong geng da base": "ccrcgp-wolong-shenshuping-base",
  "ccrcgp gengda shenshuping base": "ccrcgp-wolong-shenshuping-base",
  "chengdu research base": "chengdu-research-base",
  "zoo negara": "zoo-negara",
  "crbgpb panda valley": "chengdu-panda-valley",
  "sun island giant panda hall": "sun-island-panda-pavilion",
  "qinling four treasures science park": "qinling-four-treasures-park",
};

/** Zoos that are not published places yet and that records only name in English. */
const ZOO_ZH: Readonly<Record<string, string>> = {
  "chapultepec zoo": "查普尔特佩克动物园",
  "chengdu zoo": "成都动物园",
  "copenhagen zoo": "哥本哈根动物园",
  "guangzhou zoo": "广州动物园",
  "jinan zoo": "济南动物园",
  "liuzhou zoo": "柳州动物园",
  "shanghai zoo": "上海动物园",
  "shenyang forest zoo": "沈阳森林动物园",
  "tianjin zoo": "天津动物园",
  "wenzhou zoo": "温州动物园",
  "wuhan zoo": "武汉动物园",
};

function plain(name: string): string {
  return name.replace(/’/gu, "'").replace(/\s*[(（].*$/u, "").trim().toLowerCase();
}

function recordedDay(fieldKey: string, value: Record<string, unknown>): string | null {
  const written = DATE_KEYS.map((key) => value[key]).find((item) => typeof item === "string" && /^20\d\d(?:-\d\d(?:-\d\d)?)?$/u.test(item));
  if (typeof written === "string") return written;
  const inKey = /_(20\d\d)(?:_?([01]\d)(?:_?([0-3]\d))?)?(?:_|$)/u.exec(fieldKey);
  return inKey ? inKey.slice(1).filter(Boolean).join("-") : null;
}

function findPlace(written: string, places: readonly V2Place[]): V2Place | undefined {
  // "Shanghai Zoo / 上海动物园" names one place twice.
  // "Rising Sun pavilion, Chengdu Research Base" ends with the place itself.
  const names = written.split(/\s+\/\s+/u).map(plain).filter(Boolean);
  for (const name of [...names, ...names.flatMap((item) => item.split(", ").slice(1))]) {
    const place = places.find((item) => item.slug === PLACE_ALIASES[name])
      // A pavilion of a place, such as "北京动物园亚运馆", is written behind its name.
      ?? places.find((item) => item.placeType !== "coarse_location"
        && [item.nameZh, item.nameEn].some((official) => official && (plain(official) === name || name.startsWith(plain(official)))));
    if (place) return place;
  }
  return undefined;
}

/** The newest record of where a panda lives, among those that have a name in this language. */
export function recordedHome(panda: V2Panda, places: readonly V2Place[], locale: PublicLocale): RecordedHome | null {
  const facts = panda.facts.filter((fact) => LOCATION_KEY.test(fact.fieldKey) && !UNCHECKED_KEY.test(fact.fieldKey));
  // A disputed record comes without its value, so it can only cast doubt on the others.
  const disputed = facts.some((fact) => fact.status === "disputed");
  const records = facts.flatMap((fact) => {
    if (typeof fact.value !== "object" || fact.value === null || Array.isArray(fact.value)) return [];
    const value = fact.value as Record<string, unknown>;
    const written = NAME_KEYS.map((key) => value[key]).find((item) => typeof item === "string" && item.trim());
    return typeof written === "string" ? [{ written, seenOn: recordedDay(fact.fieldKey, value), status: fact.status, checkedOn: fact.lastVerifiedOn }] : [];
  }).sort((left, right) => (right.seenOn ?? right.checkedOn).localeCompare(left.seenOn ?? left.checkedOn));
  const newest = records[0];
  if (!newest) return null;

  const place = findPlace(newest.written, places);
  const placeName = place && (locale === "zh" ? place.nameZh ?? place.nameEn : place.nameEn ?? place.nameZh);
  // Some Chinese names have an English remark behind them.
  const name = placeName
    ?? textInLocale(newest.written, locale)?.replace(/（[\w\s]+）$/u, "")
    ?? (locale === "zh" ? ZOO_ZH[plain(newest.written)] : null);
  if (!name || name === "Panda House") return null;
  return {
    slug: place?.slug ?? null,
    name,
    seenOn: newest.seenOn,
    doubt: disputed ? "disputed" : newest.status === "provisional" ? "provisional" : null,
  };
}

export function recordedHomeLine({ name, seenOn }: Pick<RecordedHome, "name" | "seenOn">, locale: PublicLocale): string {
  const when = seenOn && new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", {
    year: "numeric",
    month: seenOn.length > 4 ? "long" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${seenOn.slice(0, 7).padEnd(7, "-01")}-01T00:00:00Z`));
  return locale === "zh" ? `${when ? `${when}的` : "最近的"}记录里住在${name}` : `Last recorded at ${name}${when ? ` in ${when}` : ""}`;
}
