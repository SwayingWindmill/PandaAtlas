import type { LineageLink } from "../family-tree.ts";
import type { PandaSex } from "../panda-record.ts";
import { FACE_PHOTOS, type FacePhoto } from "./face-photos.ts";

/** A living panda that can be asked about. */
export interface FacePanda {
  id: string;
  slug: string;
  name: string;
  sex: PandaSex;
  /** As exact as it is known: a day, a month or a year. */
  birthDate: string | null;
  home: string | null;
  mother: { id: string; name: string } | null;
  twins: string[];
}

export type FaceKind = "find" | "name" | "rare" | "grow" | "clue" | "mom" | "twin" | "match" | "angle" | "line" | "eye";

export interface Shown {
  panda: FacePanda;
  photo: FacePhoto;
}

export interface FaceQuestion {
  kind: FaceKind;
  answer: Shown;
  /** What is held next to the options: the cub it was, the child it has, another photo of it. */
  beside: Shown | null;
  options: Shown[];
}

/** From easy to hard, turn and turn about. */
const ROUNDS: readonly (readonly FaceKind[])[] = [
  ["find", "grow", "clue", "match", "line"],
  ["name", "mom", "twin", "angle", "eye"],
];
export const FACES_A_ROUND = 5;
/** From here on, whoever is known already comes first: the hard ones are no way to meet a panda. */
const HARD_FROM = 3;
const OPTIONS = 4;
/** The first round of a new fan should hold somebody they have heard of. */
const WELL_KNOWN: ReadonlySet<string> = new Set(["fu-bao", "he-hua-chengdu", "xiang-xiang", "bao-li", "qing-bao", "xiao-qi-ji", "rui-bao", "hui-bao", "meng-lan", "le-bao", "mei-xiang", "huanlili", "xin-bao", "yuan-yuan-1294", "xiao-xiao", "lei-lei", "shin-shin", "ri-ri", "kai-kai-singapore", "ya-ya-memphis", "an-an-hk-2019", "katyusha"]);
/** Its brown fur gives it away among all others. */
const BROWN = "qizai-qinling";

export const photosOf = ({ slug }: { slug: string }): readonly FacePhoto[] => FACE_PHOTOS[slug] ?? [];
export const canBeAsked = (panda: { slug: string }): boolean => photosOf(panda).length > 0;

/** What a photo is remembered by. */
export function photoId({ slug }: { slug: string }, { file }: FacePhoto): string {
  return file?.slice(0, 10) ?? slug;
}

/** Who can be asked about, and what is known of them. `published` also holds the pandas that are not asked about, such as a mother that has died. */
export function facePandas<P extends Omit<FacePanda, "mother" | "twins">>(living: readonly P[], published: readonly { id: string; name: string }[], links: readonly LineageLink[]): FacePanda[] {
  const names = new Map(published.map(({ id, name }) => [id, name]));
  const mothers = new Map(links.filter((link) => link.parentRole === "mother" && link.status === "confirmed").map((link) => [link.childId, link.parentId]));
  const litter = ({ id, birthDate }: { id: string; birthDate: string | null }) => (birthDate?.length === 10 && mothers.has(id) ? `${mothers.get(id)} ${birthDate}` : null);
  return living.filter(canBeAsked).map(({ id, slug, name, sex, birthDate, home }) => {
    const mother = mothers.get(id);
    const motherName = mother && names.get(mother);
    const own = litter({ id, birthDate });
    return {
      id, slug, name, sex, birthDate, home,
      mother: mother && motherName ? { id: mother, name: motherName } : null,
      twins: own ? living.filter((other) => other.id !== id && litter(other) === own).map((other) => other.id) : [],
    };
  });
}

export interface RoundInput {
  pandas: readonly FacePanda[];
  /** Counts on from round to round. */
  round: number;
  known: ReadonlySet<string>;
  /** Got wrong some days ago: they come first. */
  due: readonly string[];
  /** The photos this fan has recognised a panda in. */
  seen: ReadonlySet<string>;
  /** Asked in the round before. */
  recent?: ReadonlySet<string>;
  /** Whether there is a large photo of a panda here, with its name to stand behind its head. */
  large: (slug: string) => boolean;
  random?: () => number;
}

const grown = (panda: FacePanda) => photosOf(panda).filter((photo) => !photo.cub);
const cubs = (panda: FacePanda) => photosOf(panda).filter((photo) => photo.cub);
const traced = (photos: readonly FacePhoto[]) => photos.filter((photo) => photo.eyes);

/** Five questions, each about another panda, from easy to hard. */
export function faceRound({ pandas, round, known, due, seen, recent = new Set(), large, random = Math.random }: RoundInput): FaceQuestion[] {
  const mixed = <T,>(items: readonly T[]): T[] => {
    const list = [...items];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  };
  const byId = new Map(pandas.map((panda) => [panda.id, panda]));
  // Whoever is not asked about any more must not keep the others waiting.
  const owed = due.filter((id) => byId.has(id));
  const asked = new Set<string>();
  const big = (panda: FacePanda) => (large(panda.slug) ? photosOf(panda).find((photo) => photo.file === null) : undefined);
  const fresh = (panda: FacePanda, photos: readonly FacePhoto[]) => mixed(photos).sort((a, b) => Number(seen.has(photoId(panda, a))) - Number(seen.has(photoId(panda, b))))[0]!;

  /** Whoever fits a question, the best one first. */
  function whom(step: number, fits: (panda: FacePanda) => boolean): FacePanda | undefined {
    const rank = ({ id, slug }: FacePanda) => {
      if (owed.includes(id)) return 0;
      const again = recent.has(id) ? 4 : 0;
      if (step >= HARD_FROM) return again + (known.has(id) ? 1 : WELL_KNOWN.has(slug) ? 2 : 3);
      return again + (known.has(id) ? 3 : WELL_KNOWN.has(slug) ? 1 : 2);
    };
    return mixed(pandas.filter((panda) => !asked.has(panda.id) && fits(panda))).sort((a, b) => rank(a) - rank(b))[0];
  }

  /** The answer among others, fewer than usual where there are not enough. No two of them share a name. */
  function among(answer: Shown, photos: (panda: FacePanda) => readonly FacePhoto[], fits: (panda: FacePanda) => boolean = () => true): Shown[] | null {
    const names = new Set([answer.panda.name]);
    const others: Shown[] = [];
    for (const panda of mixed(pandas)) {
      if (others.length === OPTIONS - 1) break;
      if (panda.id === answer.panda.id || panda.slug === BROWN || names.has(panda.name) || !fits(panda)) continue;
      const choice = mixed(photos(panda))[0];
      if (!choice) continue;
      names.add(panda.name);
      others.push({ panda, photo: choice });
    }
    return others.length > 0 ? mixed([answer, ...others]) : null;
  }

  function ask(kind: FaceKind, step: number): FaceQuestion | null {
    const plain = (panda: FacePanda) => panda.slug !== BROWN;
    const make = (panda: FacePanda | undefined, photo: (panda: FacePanda) => FacePhoto, options: (answer: Shown) => Shown[] | null, beside: (panda: FacePanda) => Shown | null = () => null): FaceQuestion | null => {
      if (!panda) return null;
      const answer = { panda, photo: photo(panda) };
      const list = options(answer);
      return list && { kind, answer, beside: beside(panda), options: list };
    };
    switch (kind) {
      case "rare":
        return make(pandas.find((panda) => panda.slug === BROWN && !known.has(panda.id) && !recent.has(panda.id)), (panda) => photosOf(panda)[0]!, (answer) => among(answer, grown));
      case "find":
        return make(whom(step, (panda) => plain(panda) && grown(panda).length > 0), (panda) => photosOf(panda)[0]!, (answer) => among(answer, grown));
      case "name":
        return make(whom(step, (panda) => plain(panda) && big(panda) !== undefined), (panda) => big(panda)!, (answer) => among(answer, photosOf));
      case "eye":
        return make(whom(step, (panda) => plain(panda) && big(panda)?.eyes !== undefined), (panda) => big(panda)!, (answer) => among(answer, photosOf));
      case "grow":
        return make(
          whom(step, (panda) => grown(panda).length > 0 && cubs(panda).length > 0),
          (panda) => fresh(panda, grown(panda)),
          (answer) => among(answer, grown),
          (panda) => ({ panda, photo: cubs(panda)[0]! }),
        );
      case "clue":
        // Whoever has the same mother would fit most of what is said.
        return make(
          whom(step, (panda) => plain(panda) && grown(panda).length > 0 && [panda.sex !== "unknown", panda.birthDate, panda.home, panda.mother].filter(Boolean).length > 2),
          (panda) => fresh(panda, grown(panda)),
          (answer) => among(answer, grown, ({ mother, home, birthDate, sex }) => {
            const { panda } = answer;
            const same = [!sex || sex === "unknown" || sex === panda.sex, birthDate?.slice(0, 4) === panda.birthDate?.slice(0, 4), home === panda.home];
            return (!mother || mother.id !== panda.mother?.id) && same.includes(false);
          }),
        );
      case "mom": {
        const children = (mother: FacePanda) => pandas.filter((panda) => panda.mother?.id === mother.id && panda.name !== mother.name);
        const mother = whom(step, (panda) => grown(panda).length > 0 && children(panda).length > 0);
        const child = mother && mixed(children(mother))[0]!;
        return make(
          mother,
          (panda) => fresh(panda, grown(panda)),
          (answer) => among(answer, grown, (panda) => panda.sex === "female" && panda.id !== child!.id),
          () => ({ panda: child!, photo: photosOf(child!)[0]! }),
        );
      }
      case "twin": {
        const twin = (panda: FacePanda) => panda.twins.map((id) => byId.get(id)).find((other) => other && other.name !== panda.name && grown(other).length > 0);
        return make(
          whom(step, (panda) => grown(panda).length > 0 && twin(panda) !== undefined),
          (panda) => fresh(panda, grown(panda)),
          (answer) => mixed([answer, { panda: twin(answer.panda)!, photo: mixed(grown(twin(answer.panda)!))[0]! }]),
        );
      }
      case "match":
        return make(whom(step, (panda) => traced(photosOf(panda)).length > 0), (panda) => fresh(panda, traced(photosOf(panda))), (answer) => among(answer, (panda) => traced(photosOf(panda))));
      case "line":
        return make(whom(step, (panda) => traced(grown(panda)).length > 0), (panda) => fresh(panda, traced(grown(panda))), (answer) => among(answer, (panda) => traced(grown(panda))));
      case "angle": {
        const panda = whom(step, (one) => traced(grown(one)).length > 1);
        const photo = panda && fresh(panda, traced(grown(panda)));
        return make(
          panda,
          () => photo!,
          (answer) => among(answer, (one) => traced(grown(one))),
          (one) => ({ panda: one, photo: traced(grown(one)).find((other) => other !== photo)! }),
        );
      }
    }
  }

  const kinds = ROUNDS[round % ROUNDS.length]!;
  const brown = pandas.find((panda) => panda.slug === BROWN);
  const rare = brown && (owed.includes(brown.id) || (owed.length === 0 && random() < 0.2));
  return kinds.flatMap((kind, step) => {
    const wanted: FaceKind[] = kind === "find" && rare ? ["rare", kind] : [kind];
    for (const each of [...wanted, "name", "find", "match"] as const) {
      const question = ask(each, step);
      if (!question) continue;
      asked.add(question.answer.panda.id);
      return question;
    }
    return [];
  });
}
