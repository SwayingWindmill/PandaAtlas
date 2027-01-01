import { type Locale, primaryName, readableName, type V2Panda } from "./panda-record.ts";

/** What a panda can be found by. */
export interface PandaToFind {
  slug: string;
  name: string;
  /** Its name in Latin letters. */
  latin: string | null;
  /** What fans call it. */
  nicknames: readonly string[];
  /** Other spellings and older names. */
  also: readonly string[];
  born: string | null;
  /** The slug of the place it lives at. */
  home: string | null;
  /** Of two that match as well, the higher one comes first. */
  known: number;
}

export interface PlaceToFind {
  slug: string;
  name: string;
  /** The city, the official name and the name in the other language. */
  names: readonly string[];
}

/** What the query was found in. */
export type FoundBy = "name" | "nickname" | "also" | "latin" | "born" | "home";

export type Found<P extends PandaToFind, H extends PlaceToFind> =
  /** `word` is the nickname or other name that matched. */
  | { kind: "panda"; panda: P; by: FoundBy; word: string | null }
  | { kind: "place"; place: H; residents: P[] };

/** Case, accents, spaces and punctuation don't matter: "Fu Bao", "fubao" and "fu-bao" match. */
export function plainTerm(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[\s_\-:·.,()'’、，。#]+/gu, "");
}

/** "hh" of "He Hua". One word gives nothing: its one letter would match every panda. */
function initialsOf(latin: string): string {
  const words = latin.normalize("NFKD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().split(/[\s_\-:]+/u).filter((word) => /^[a-z]/u.test(word));
  return words.length > 1 ? words.map((word) => word[0]).join("") : "";
}

const HAN_NAME = /^[\u3400-\u9fff]{1,5}$/u;
const LATIN_NAME = /^[a-zA-Z\u00c0-\u024f\d'’-]+(?: [a-zA-Z\u00c0-\u024f\d'’-]+){0,2}$/u;
/** Some aliases are page addresses. */
const ADDRESS = /^[a-z0-9]+(?:-[a-z0-9]+)+$/u;

/** The names of a panda, each once: its own, what fans call it, and the rest. */
export function namesToFindBy(panda: V2Panda, name: string, locale: Locale): Pick<PandaToFind, "latin" | "nicknames" | "also"> {
  const latin = primaryName(panda, "en");
  const seen = new Set([name, latin ?? ""].map(plainTerm));
  const own = (values: readonly string[], isName: (part: string) => boolean) => values.flatMap((value) => {
    // "Yun Chuan / 云川" is two names, and "娅光 (Ya Ya" one with the start of a remark.
    const parts = readableName(value).split(/\s+\/\s+/u).map((part) => part.replace(/\s*\(.*$/u, "").trim());
    return parts.filter((part) => {
      const term = plainTerm(part);
      if (!term || seen.has(term) || !isName(part)) return false;
      seen.add(term);
      return true;
    });
  });
  const inLocaleFirst = [...panda.names].sort((left, right) => Number(right.languageTag.startsWith(locale)) - Number(left.languageTag.startsWith(locale)));
  const valuesOf = (nickname: boolean) => inLocaleFirst.filter((item) => (item.nameKind === "nickname") === nickname).map((item) => item.value);
  const nicknames = own(valuesOf(true), () => true);
  return { latin, nicknames, also: own(valuesOf(false), (part) => !ADDRESS.test(part) && (HAN_NAME.test(part) || LATIN_NAME.test(part))) };
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const two = (value: string | number) => String(value).padStart(2, "0");

/** The birthdays a query asks for: a day, a month or a year, or as much of them as is written. `today` is a UTC midnight. */
function birthdaysIn(query: string, today: number): ((born: string) => boolean) | null {
  const text = query.normalize("NFKC").trim().toLowerCase().replace(/(?:出生|生日|生)$/u, "").trim();
  const born = (year?: string, month?: string | number, day?: string | number) => (date: string) =>
    (!year || date.slice(0, 4) === year) && (!month || date.slice(5, 7) === two(month)) && (!day || date.slice(8, 10) === two(day));
  if (/^(?:今天|today)$/u.test(text)) return born(undefined, new Date(today).getUTCMonth() + 1, new Date(today).getUTCDate());
  const whole = /^((?:19|20)\d\d)\s*[年\-./]\s*(\d{1,2})(?:\s*[月\-./]\s*(\d{1,2})\s*[日号]?|\s*月)?$/u.exec(text) ?? /^((?:19|20)\d\d)(0[1-9]|1[0-2])([0-3]\d)$/u.exec(text);
  if (whole) return born(whole[1], whole[2], whole[3]);
  const day = /^(\d{1,2})\s*[月\-./]\s*(\d{1,2})\s*[日号]?$/u.exec(text) ?? /^(0[1-9]|1[0-2])([0-3]\d)$/u.exec(text);
  if (day) return born(undefined, day[1], day[2]);
  const month = /^(\d{1,2})\s*月$/u.exec(text);
  if (month) return born(undefined, month[1]);
  const year = /^((?:19|20)\d\d)\s*年?$/u.exec(text);
  if (year) return born(year[1]);
  const written = /^(?:(\d{1,2})\s+)?([a-z]{3,9})(?:\s+(\d{1,2}))?(?:,?\s+((?:19|20)\d\d))?$/u.exec(text);
  const named = written ? MONTHS.findIndex((name) => name === written[2] || name.slice(0, 3) === written[2]) + 1 : 0;
  return named ? born(written![4], named, written![1] ?? written![3]) : null;
}

interface Terms {
  name: string;
  nicknames: string[];
  also: string[];
  latin: string;
  initials: string;
}

/** Finds pandas by name, nickname, pinyin, birthday and home, and the places they live at. */
export class PandaFinder<P extends PandaToFind, H extends PlaceToFind = PlaceToFind> {
  readonly pandas: readonly P[];
  readonly places: readonly H[];
  private readonly terms: Terms[];
  private readonly placeTerms: string[][];

  constructor(pandas: readonly P[], places: readonly H[]) {
    // Best known first, so that equal matches are already in order.
    this.pandas = [...pandas].sort((left, right) => right.known - left.known);
    this.places = places;
    this.terms = this.pandas.map((panda) => ({
      name: plainTerm(panda.name),
      nicknames: panda.nicknames.map(plainTerm),
      also: panda.also.map(plainTerm),
      latin: plainTerm(panda.latin ?? ""),
      initials: initialsOf(panda.latin ?? ""),
    }));
    this.placeTerms = places.map((place) => [place.name, ...place.names].map(plainTerm));
  }

  residentsOf(slug: string): P[] {
    return this.pandas.filter((panda) => panda.home === slug);
  }

  find(query: string, today: number): Found<P, H>[] {
    const term = plainTerm(query);
    if (!term) return [];
    const born = birthdaysIn(query, today);
    const found: Array<{ item: Found<P, H>; points: number }> = [];
    const homes = new Set<string>();
    this.places.forEach((place, index) => {
      // One letter, or a word such as "zoo", is in the name of half of them.
      const enough = /[a-z0-9]/u.test(term) ? term.length > 3 : true;
      if (!enough || !this.placeTerms[index]!.some((name) => name.includes(term))) return;
      homes.add(place.slug);
      // 爱宝 is a panda before it is the start of 爱宝乐园; 北京 is a place. It always stands before those who live there.
      const points = this.placeTerms[index]!.includes(term) ? 200 : term.length > 1 && this.placeTerms[index]!.some((name) => name.startsWith(term)) ? 95 : 60;
      found.push({ item: { kind: "place", place, residents: this.residentsOf(place.slug) }, points });
    });
    this.pandas.forEach((panda, index) => {
      const match = matchIn(this.terms[index]!, term)
        ?? (born && panda.born && born(panda.born) ? { points: 60, by: "born" as const } : null)
        ?? (panda.home && homes.has(panda.home) ? { points: 40, by: "home" as const } : null);
      if (!match) return;
      const word = match.by === "nickname" ? panda.nicknames[match.at ?? 0]! : match.by === "also" ? panda.also[match.at ?? 0]! : null;
      found.push({ item: { kind: "panda", panda, by: match.by, word }, points: match.points + Math.min(panda.known, 19) });
    });
    return found.sort((left, right) => right.points - left.points).map(({ item }) => item);
  }

  /** Names that share a character, or most of the sounds, with a name nobody has. */
  near(query: string, count = 4): P[] {
    const term = plainTerm(query);
    const characters = [...term].filter((letter) => /[\u3400-\u9fff]/u.test(letter));
    const sounds = pairsOf(term.replace(/[^a-z]/gu, ""));
    return this.pandas
      .map((panda, index) => {
        const { name, nicknames, latin } = this.terms[index]!;
        const shared = characters.filter((letter) => [name, ...nicknames].some((item) => item.includes(letter))).length;
        const heard = pairsOf(latin);
        const alike = sounds.filter((pair) => heard.includes(pair)).length / Math.max(sounds.length, heard.length, 1);
        return { panda, points: shared * 20 + (alike >= 0.5 ? alike * 40 : 0) };
      })
      .filter(({ points }) => points > 0)
      .sort((left, right) => right.points + right.panda.known - left.points - left.panda.known)
      .slice(0, count)
      .map(({ panda }) => panda);
  }
}

const pairsOf = (word: string) => [...word].slice(1).map((letter, index) => word[index]! + letter);

function matchIn({ name, nicknames, also, latin, initials }: Terms, term: string): { points: number; by: FoundBy; at?: number } | null {
  const inNickname = nicknames.findIndex((item) => item.includes(term));
  const inAlso = also.findIndex((item) => item.includes(term));
  const nickname = nicknames.indexOf(term);
  const other = also.indexOf(term);
  const long = term.length > 1;
  if (name === term) return { points: 100, by: "name" };
  if (nickname >= 0) return { points: 98, by: "nickname", at: nickname };
  if (other >= 0) return { points: 90, by: "also", at: other };
  if (latin === term) return { points: 88, by: "latin" };
  if (name.startsWith(term)) return { points: 80, by: "name" };
  if (inNickname >= 0) return { points: 76, by: "nickname", at: inNickname };
  if (long && latin.startsWith(term)) return { points: 70, by: "latin" };
  if (long && initials === term) return { points: 66, by: "latin" };
  if (name.includes(term)) return { points: 62, by: "name" };
  if (long && inAlso >= 0) return { points: 55, by: "also", at: inAlso };
  if (term.length > 2 && latin.includes(term)) return { points: 46, by: "latin" };
  return null;
}
