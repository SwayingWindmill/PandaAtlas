import type { PandaSex, PhotoFocus } from "@zhipanda/my-panda";

/** One panda of the tree. Its parents are places in the same list. */
export interface FamilyPanda {
  slug: string;
  name: string;
  /** Its name in the other language, for the search. */
  alias: string | null;
  sex: PandaSex;
  born: string | null;
  gone: boolean;
  photo: string | null;
  focus: PhotoFocus | null;
  ground: string | null;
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

const fullDay = (born: string | null) => (born && /^\d{4}-\d{2}-\d{2}$/u.test(born) ? born : null);

export class FamilyTree {
  readonly pandas: readonly FamilyPanda[];
  private readonly children: number[][];

  constructor(pandas: readonly FamilyPanda[]) {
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
