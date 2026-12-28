import type { ChildWord, Family, FamilyTree, Kin, SiblingWord } from "./family-tree";

export type NodeWord = SiblingWord | ChildWord | "father" | "mother" | "fathers-father" | "fathers-mother" | "mothers-father" | "mothers-mother" | "self";

/** A round photo in the drawing. Across is measured from the middle, down from the top, to the middle of the photo. */
export interface TreeNode extends Kin {
  x: number;
  y: number;
  radius: number;
  word: NodeWord;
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
  labels: Array<{ x: number; y: number; side: "sameFather" | "sameMother" }>;
  height: number;
  /** On a narrow screen siblings and children are lists under the drawing. */
  narrow: boolean;
}

const NARROW = 700;
const SMALL = 42;
const STEP = 98;
const ROW = 148;
/** From the middle of a small photo to the end of the words under it. */
const BELOW_SMALL = SMALL + 68;
const CORNER = 18;

/** A line from (x, top) along `rail` to a photo at `to`, with one round corner. */
function hook(from: number, rail: number, to: number, bottom: number): string {
  const direction = Math.sign(to - from);
  if (Math.abs(to - from) <= CORNER) return `M${to} ${rail}V${bottom}`;
  return `M${from} ${rail}H${to - direction * CORNER}Q${to} ${rail} ${to} ${rail + CORNER}V${bottom}`;
}

export function layoutTree(tree: FamilyTree, at: number, family: Family, width: number): TreeLayout {
  const narrow = width < NARROW;
  const { father, mother, grandparents, full, sameFather, sameMother, children } = family;
  const nodes: TreeNode[] = [];
  const lines: TreeLine[] = [];
  const labels: TreeLayout["labels"] = [];

  const grand = narrow ? 24 : 32;
  const parent = narrow ? 46 : 62;
  const middle = narrow ? 84 : 112;
  const apart = narrow ? Math.round(width * 0.25) : 176;
  const grandApart = narrow ? Math.round(width * 0.115) : 66;

  const grandY = grand + 4;
  const parentY = grandparents.length ? grandY + grand + (narrow ? 76 : 74) + parent : parent + 4;
  const middleY = father || mother ? parentY + parent + (narrow ? 64 : 112) + middle : middle + 10;

  for (const item of grandparents) {
    const parentX = item.side === "father" ? -apart : apart;
    const x = parentX + (item.role === "father" ? -grandApart : grandApart);
    const turn = Math.sign(parentX - x) * 12;
    lines.push({
      key: `${item.side}s-${item.role}`,
      path: `M${x} ${grandY + grand + 50}Q${x} ${grandY + grand + 62} ${x + turn} ${grandY + grand + 62}H${parentX}V${parentY - parent}`,
      own: false,
      sure: item.sure,
    });
    nodes.push({ at: item.at, sure: item.sure, x, y: grandY, radius: grand, word: `${item.side}s-${item.role}` });
  }
  for (const [word, link, x] of [["father", father, -apart], ["mother", mother, apart]] as const) {
    if (!link) continue;
    lines.push({ key: word, path: `M${x} ${parentY}H${Math.sign(x) * 22}Q0 ${parentY} 0 ${parentY + 22}V${middleY - middle}`, own: true, sure: link.sure });
    nodes.push({ ...link, x, y: parentY, radius: parent, word });
  }

  let bottom = middleY + middle + 78;
  if (!narrow) {
    const rail = parentY + parent + 90;
    const beside = middle + 24;
    const columns = Math.floor((width / 2 - beside) / STEP);
    const own = tree.pandas[at]!.born ?? "9999";
    const isElder = (kin: Kin) => (tree.pandas[kin.at]!.born ?? "9999") < own;

    const place = (list: readonly Kin[], start: number, direction: number, perRow: number, line: (x: number, top: number) => string) =>
      list.map((kin, index) => {
        const row = Math.floor(index / perRow);
        const x = start + direction * (STEP * (index % perRow) + STEP / 2);
        const y = middleY - (list.length > perRow ? 44 : 0) + row * ROW;
        if (row === 0) lines.push({ key: `sibling-${kin.at}`, path: line(x, y - SMALL), own: false, sure: kin.sure });
        nodes.push({ ...kin, x, y, radius: SMALL, word: tree.siblingWord(at, kin.at) });
        bottom = Math.max(bottom, y + BELOW_SMALL);
        return x;
      });

    const side = (whole: readonly Kin[], half: readonly Kin[], direction: number, key: "sameFather" | "sameMother") => {
      // Half-siblings keep at least one column.
      const wholeColumns = Math.min(half.length ? columns - 1 : columns, whole.length > 3 ? Math.ceil(whole.length / 2) : whole.length);
      place(whole, direction * beside, direction, Math.max(1, wholeColumns), (x, top) => hook(0, rail, x, top));
      if (!half.length) return;
      const room = width / 2 - beside - wholeColumns * STEP;
      const gap = whole.length ? Math.min(30, room - STEP) : 0;
      const halfColumns = Math.min(half.length, Math.floor((room - gap) / STEP));
      const parentX = direction * apart;
      const halfRail = rail - 24;
      const xs = place(half, direction * (beside + wholeColumns * STEP + gap), direction, halfColumns, (x, top) =>
        `M${parentX} ${parentY + parent + 48}${hook(parentX, halfRail, x, top).replace(/^M\S+ (\S+)/u, "V$1")}`);
      labels.push({ x: (xs[0]! + xs[Math.min(halfColumns, half.length) - 1]!) / 2, y: halfRail, side: key });
    };
    side(full.filter(isElder).reverse(), sameFather, -1, "sameFather");
    side(full.filter((kin) => !isElder(kin)), sameMother, 1, "sameMother");

    if (children.length) {
      const step = 112;
      const rows = Math.ceil(children.length / Math.min(11, Math.floor(width / step)));
      const perRow = Math.ceil(children.length / rows);
      const top = Math.max(bottom, middleY + middle + 84) + 20;
      lines.push({ key: "to-children", path: `M0 ${middleY + middle + 90}V${top}`, own: false, sure: true });
      children.forEach((kin, index) => {
        const row = Math.floor(index / perRow);
        const inRow = Math.min(perRow, children.length - row * perRow);
        const x = ((index % perRow) - (inRow - 1) / 2) * step;
        const y = top + 34 + SMALL + row * ROW;
        if (row === 0) lines.push({ key: `child-${kin.at}`, path: hook(0, top, x, y - SMALL), own: false, sure: kin.sure });
        nodes.push({ ...kin, x, y, radius: SMALL, word: tree.childWord(kin.at) });
        bottom = y + BELOW_SMALL;
      });
    }
  }
  nodes.push({ at, sure: true, x: 0, y: middleY, radius: middle, word: "self" });
  return { nodes, lines, labels, height: bottom, narrow };
}

export interface ThreadLayout {
  points: Array<{ x: number; y: number; radius: number }>;
  /** One line for each step after the first. */
  lines: string[];
  height: number;
}

/** The way between two pandas, laid out like a thread that turns at each edge. */
export function layoutThread(count: number, width: number): ThreadLayout {
  const narrow = width < NARROW;
  const perRow = narrow ? 3 : Math.min(7, Math.max(4, Math.floor(width / 170)));
  const [small, end, rowHeight] = narrow ? [38, 48, 176] : [52, 72, 214];
  const step = width / perRow;
  const points = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / perRow);
    const column = row % 2 ? perRow - 1 - (index % perRow) : index % perRow;
    return {
      x: Math.round(column * step + step / 2 - width / 2),
      y: row * rowHeight + end + 8,
      radius: index === 0 || index === count - 1 ? end : small,
    };
  });
  const lines = points.slice(1).map((point, index) => {
    const before = points[index]!;
    if (before.y === point.y) return `M${before.x} ${before.y}H${point.x}`;
    const out = Math.round((before.x > 0 ? 1 : -1) * step * 0.62);
    return `M${before.x} ${before.y}C${before.x + out} ${before.y} ${point.x + out} ${point.y} ${point.x} ${point.y}`;
  });
  return { points, lines, height: (points.at(-1)?.y ?? 0) + end + 78 };
}
