import type { PandaSex } from "./panda-record.ts";

/** One panda of the tree. Its parents are places in the same list. */
export interface FamilyMember {
  slug: string;
  sex: PandaSex;
  born: string | null;
  father: ParentLink | null;
  mother: ParentLink | null;
}

export interface ParentLink {
  at: number;
  /** False while no official record confirms it. */
  sure: boolean;
}

type ParentRole = "father" | "mother";
export type SiblingWord = "twin-sister" | "twin-brother" | "twin" | "elder-sister" | "younger-sister" | "sister" | "elder-brother" | "younger-brother" | "brother" | "sibling";
export type ChildWord = "son" | "daughter" | "child";
export type StepWord = ParentRole | ChildWord;

/** What one panda of a drawing is to the one in the middle. */
export type KinWord = SiblingWord | ChildWord | ParentRole | "fathers-father" | "fathers-mother" | "mothers-father" | "mothers-mother" | "self";

export const KIN_WORDS: Record<"zh" | "en", Record<KinWord, string>> = {
  zh: {
    self: "", father: "爸爸", mother: "妈妈",
    "fathers-father": "爷爷", "fathers-mother": "奶奶", "mothers-father": "外公", "mothers-mother": "外婆",
    "twin-sister": "双胞胎姐妹", "twin-brother": "双胞胎兄弟", twin: "双胞胎",
    "elder-sister": "姐姐", "younger-sister": "妹妹", sister: "姐妹",
    "elder-brother": "哥哥", "younger-brother": "弟弟", brother: "兄弟", sibling: "兄弟姐妹",
    son: "儿子", daughter: "女儿", child: "孩子",
  },
  en: {
    self: "", father: "father", mother: "mother",
    "fathers-father": "grandfather", "fathers-mother": "grandmother", "mothers-father": "grandfather", "mothers-mother": "grandmother",
    "twin-sister": "twin sister", "twin-brother": "twin brother", twin: "twin",
    "elder-sister": "older sister", "younger-sister": "younger sister", sister: "sister",
    "elder-brother": "older brother", "younger-brother": "younger brother", brother: "brother", sibling: "sibling",
    son: "son", daughter: "daughter", child: "cub",
  },
};

export interface Family {
  father: ParentLink | null;
  mother: ParentLink | null;
  /** Father's father, father's mother, mother's father, mother's mother. A panda that is more than one thing is only the closest. */
  grandparents: Array<{ at: number; sure: boolean; side: ParentRole; role: ParentRole }>;
  /** Same father and same mother. */
  full: Kin[];
  sameFather: Kin[];
  sameMother: Kin[];
  children: Kin[];
}

export interface Kin {
  at: number;
  sure: boolean;
}

/** One stop on the way from one panda to another, and what it is to the stop before. */
export interface Step {
  at: number;
  word: StepWord | null;
  sure: boolean;
}

/** A published record that says who the father or the mother of a panda is. */
export interface LineageLink {
  childId: string;
  parentId: string;
  parentRole: ParentRole;
  status: string;
}

/** The pandas with a published parent or child, each knowing where in the list its parents are. */
export function connectFamily<P extends { id: string; sex: PandaSex }>(published: readonly P[], links: readonly LineageLink[]): Array<P & Pick<FamilyMember, "father" | "mother">> {
  const related = new Set(links.flatMap((link) => [link.childId, link.parentId]));
  const members = published.filter((panda) => related.has(panda.id));
  const at = new Map(members.map((panda, index) => [panda.id, index]));
  const parents = new Map<string, ParentLink>();
  // Being somebody's father says it too.
  const sexOf = new Map<string, PandaSex>();
  for (const link of links) {
    const parent = at.get(link.parentId);
    const sure = link.status !== "tentative";
    if (parent !== undefined) parents.set(`${link.childId}:${link.parentRole}`, { at: parent, sure });
    if (sure) sexOf.set(link.parentId, link.parentRole === "father" ? "male" : "female");
  }
  return members.map((panda) => ({
    ...panda,
    sex: panda.sex === "unknown" ? sexOf.get(panda.id) ?? panda.sex : panda.sex,
    father: parents.get(`${panda.id}:father`) ?? null,
    mother: parents.get(`${panda.id}:mother`) ?? null,
  }));
}

/** Half-siblings a fan is most likely to know, best known first. */
const WELL_KNOWN = ["meng-lan", "he-hua-chengdu", "fu-bao", "xiang-xiang", "xi-lun", "rui-bao"];

/** The confirmed half-sibling worth telling about. */
export function wellKnownHalf(tree: FamilyTree, family: Family): Kin | undefined {
  const half = [...family.sameFather, ...family.sameMother].filter((kin) => kin.sure);
  return WELL_KNOWN.map((slug) => half.find((kin) => tree.pandas[kin.at]!.slug === slug)).find(Boolean) ?? half[0];
}

const fullDay = (born: string | null) => (born && /^\d{4}-\d{2}-\d{2}$/u.test(born) ? born : null);

export class FamilyTree<P extends FamilyMember = FamilyMember> {
  readonly pandas: readonly P[];
  private readonly children: number[][];

  constructor(pandas: readonly P[]) {
    this.pandas = pandas;
    this.children = pandas.map(() => []);
    pandas.forEach((panda, at) => {
      for (const parent of [panda.father, panda.mother]) if (parent) this.children[parent.at]!.push(at);
    });
    for (const list of this.children) list.sort((left, right) => this.byBirth(left, right));
  }

  find(slug: string | null | undefined): number {
    return slug ? this.pandas.findIndex((panda) => panda.slug === slug) : -1;
  }

  childrenOf(at: number): Kin[] {
    return this.children[at]!.map((child) => ({ at: child, sure: this.linkBetween(child, at)?.sure ?? false }));
  }

  familyOf(at: number): Family {
    const { father, mother } = this.pandas[at]!;
    const near = new Set([at, father?.at, mother?.at]);
    const family: Family = { father, mother, grandparents: [], full: [], sameFather: [], sameMother: [], children: this.childrenOf(at) };
    for (const child of family.children) near.add(child.at);
    for (const [side, parent] of [["father", father], ["mother", mother]] as const) {
      if (!parent) continue;
      for (const role of ["father", "mother"] as const) {
        const link = this.pandas[parent.at]![role];
        if (!link || near.has(link.at)) continue;
        near.add(link.at);
        family.grandparents.push({ at: link.at, sure: parent.sure && link.sure, side, role });
      }
    }
    const siblings = [...new Set([father, mother].flatMap((parent) => (parent ? this.children[parent.at]! : [])))]
      .filter((sibling) => !near.has(sibling))
      .sort((left, right) => this.byBirth(left, right));
    for (const sibling of siblings) {
      const other = this.pandas[sibling]!;
      const viaFather = father && other.father?.at === father.at ? father.sure && other.father.sure : null;
      const viaMother = mother && other.mother?.at === mother.at ? mother.sure && other.mother.sure : null;
      const kin = { at: sibling, sure: viaFather === true || viaMother === true };
      if (viaFather !== null && viaMother !== null) family.full.push({ at: sibling, sure: viaFather && viaMother });
      else if (viaFather !== null) family.sameFather.push(kin);
      else family.sameMother.push(kin);
    }
    return family;
  }

  /** What `other` is to the panda at `at`, when they share a parent. */
  siblingWord(at: number, other: number): SiblingWord {
    const [one, two] = [this.pandas[at]!, this.pandas[other]!];
    // Two half-siblings by one father can be born on the same day to different mothers.
    const differentMothers = one.mother !== null && two.mother !== null && one.mother.at !== two.mother.at;
    if (fullDay(one.born) && one.born === two.born && !differentMothers) {
      if (one.sex === two.sex && one.sex !== "unknown") return one.sex === "female" ? "twin-sister" : "twin-brother";
      return "twin";
    }
    if (two.sex === "unknown") return "sibling";
    const word = two.sex === "female" ? "sister" as const : "brother" as const;
    // A year alone does not say who came first within it.
    const length = Math.min(one.born?.length ?? 0, two.born?.length ?? 0);
    const [own, theirs] = [one.born?.slice(0, length) ?? "", two.born?.slice(0, length) ?? ""];
    if (!length || own === theirs) return word;
    return `${theirs < own ? "elder" : "younger"}-${word}`;
  }

  childWord(at: number): ChildWord {
    const { sex } = this.pandas[at]!;
    return sex === "male" ? "son" : sex === "female" ? "daughter" : "child";
  }

  /** The shortest way from one panda to another over parents and children. Null when the records do not connect them. */
  way(from: number, to: number): Step[] | null {
    const cameFrom = new Map<number, number | null>([[from, null]]);
    const queue = [from];
    for (const at of queue) {
      if (at === to) break;
      const { father, mother } = this.pandas[at]!;
      for (const next of [father?.at, mother?.at, ...this.children[at]!]) {
        if (next === undefined || cameFrom.has(next)) continue;
        cameFrom.set(next, at);
        queue.push(next);
      }
    }
    if (!cameFrom.has(to)) return null;
    const steps: Step[] = [];
    for (let at: number | null = to; at !== null; at = cameFrom.get(at) ?? null) {
      const before: number | null = cameFrom.get(at) ?? null;
      steps.unshift(before === null ? { at, word: null, sure: true } : { at, ...this.stepWord(before, at) });
    }
    return steps;
  }

  /** The longest line of confirmed parents and children that starts here. */
  lineFrom(at: number, above: readonly number[] = []): number[] {
    let longest: number[] = [];
    for (const { at: child, sure } of this.childrenOf(at)) {
      // A wrong record can make a panda its own ancestor.
      if (!sure || child === at || above.includes(child)) continue;
      const line = this.lineFrom(child, [...above, at]);
      if (line.length > longest.length) longest = line;
    }
    return [at, ...longest];
  }

  private stepWord(before: number, at: number): { word: StepWord; sure: boolean } {
    const { father, mother } = this.pandas[before]!;
    if (father?.at === at) return { word: "father", sure: father.sure };
    if (mother?.at === at) return { word: "mother", sure: mother.sure };
    return { word: this.childWord(at), sure: this.linkBetween(at, before)?.sure ?? false };
  }

  private linkBetween(child: number, parent: number): ParentLink | null {
    const { father, mother } = this.pandas[child]!;
    return father?.at === parent ? father : mother?.at === parent ? mother : null;
  }

  private byBirth(left: number, right: number): number {
    return (this.pandas[left]!.born ?? "9999").localeCompare(this.pandas[right]!.born ?? "9999");
  }
}
