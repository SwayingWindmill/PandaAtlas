import type { Family, FamilyTree, Kin, KinWord } from "@zhipanda/my-panda/family";

/** A round photo of the drawing, by its middle. */
export interface TreeNode extends Kin {
  x: number;
  y: number;
  size: number;
  word: KinWord;
}

export interface TreeLine {
  key: string;
  path: string;
  /** From a parent to the panda in the middle. */
  own: boolean;
  sure: boolean;
}

export interface TreeLayout {
  nodes: TreeNode[];
  lines: TreeLine[];
  height: number;
}

export const SELF = 160;
const PARENT = 96;
const GRAND = 54;
/** The height of the two lines of words under it. */
const GRAND_WORDS = 56;
const TWIN = 68;
/** How many born with it find room beside it. */
const BESIDE = 2;
const CORNER = 18;

/** Those born with it, who stand beside it. */
export const twinsOf = (tree: FamilyTree, at: number, family: Family): Kin[] =>
  family.full.filter((kin) => tree.siblingWord(at, kin.at).startsWith("twin")).slice(0, BESIDE);

/** Its parents above it, their parents above them, and those born with it beside it. */
export function layoutFamily(tree: FamilyTree, at: number, family: Family, width: number, withGrandparents = true): TreeLayout {
  const { father, mother } = family;
  const grandparents = withGrandparents ? family.grandparents : [];
  const middle = width / 2;
  const across = { father: width * 0.25, mother: width * 0.75 };
  const nodes: TreeNode[] = [];
  const lines: TreeLine[] = [];

  const grandY = GRAND / 2;
  const parentY = grandparents.length > 0 ? grandY + GRAND / 2 + GRAND_WORDS + 34 + PARENT / 2 : PARENT / 2;
  const selfY = father || mother ? parentY + PARENT / 2 + 76 + SELF / 2 : SELF / 2 + 6;
  const top = selfY - SELF / 2;

  for (const { at: grand, sure, side, role } of grandparents) {
    const x = across[side] + width * (role === "father" ? -0.123 : 0.123);
    const rail = grandY + GRAND / 2 + GRAND_WORDS + 10;
    const turn = Math.sign(across[side] - x) * 10;
    lines.push({ key: `${side}s-${role}`, path: `M${x} ${rail - 10}Q${x} ${rail} ${x + turn} ${rail}H${across[side]}V${parentY - PARENT / 2}`, own: false, sure });
    nodes.push({ at: grand, sure, x, y: grandY, size: GRAND, word: `${side}s-${role}` });
  }
  twinsOf(tree, at, family).forEach((kin, index) => {
    const direction = index === 0 ? 1 : -1;
    const x = middle + direction * (middle - TWIN / 2 - 12);
    const rail = top - 12;
    lines.push({ key: `twin-${kin.at}`, path: `M${middle} ${rail}H${x - direction * CORNER}Q${x} ${rail} ${x} ${rail + CORNER}V${selfY - TWIN / 2}`, own: false, sure: kin.sure });
    nodes.push({ ...kin, x, y: selfY + 8, size: TWIN, word: tree.siblingWord(at, kin.at) });
  });
  // The lines of the parents lie over the others.
  for (const [word, link] of [["father", father], ["mother", mother]] as const) {
    if (!link) continue;
    const x = across[word];
    lines.push({ key: word, path: `M${x} ${parentY}H${middle + Math.sign(x - middle) * CORNER}Q${middle} ${parentY} ${middle} ${parentY + CORNER}V${top}`, own: true, sure: link.sure });
    nodes.push({ ...link, x, y: parentY, size: PARENT, word });
  }
  nodes.push({ at, sure: true, x: middle, y: selfY, size: SELF, word: "self" });
  return { nodes, lines, height: selfY + SELF / 2 + 84 };
}

export interface ChainSpot {
  x: number;
  y: number;
  size: number;
  /** The words stand at the left of a photo on the right. */
  right: boolean;
}

const CHAIN_STEP = 126;
const CHAIN = 100;
const CHAIN_END = 116;

/** The way from one panda to another: down the page, from side to side. */
export function layoutChain(count: number, width: number): { spots: ChainSpot[]; paths: string[]; height: number } {
  const spots = Array.from({ length: count }, (_, index): ChainSpot => {
    const right = index % 2 === 1;
    return { x: right ? width - CHAIN_END / 2 : CHAIN_END / 2, y: 64 + index * CHAIN_STEP, size: index === 0 || index === count - 1 ? CHAIN_END : CHAIN, right };
  });
  const bend = CHAIN_STEP * 0.73;
  const paths = spots.slice(1).map((spot, index) => {
    const before = spots[index]!;
    return `M${before.x} ${before.y}C${before.x} ${before.y + bend} ${spot.x} ${spot.y - bend} ${spot.x} ${spot.y}`;
  });
  return { spots, paths, height: (spots.at(-1)?.y ?? 0) + CHAIN_END / 2 + 14 };
}
