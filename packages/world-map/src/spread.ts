/** Something round that wants to stand at a point of the map. */
export interface MapMark {
  anchorX: number;
  anchorY: number;
  radius: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SpreadOptions {
  width: number;
  /** How far down a mark may go. */
  bottom: number;
  /** Room between two marks, for the name under each. */
  gap: number;
  /** Marks closer than this start out further apart. */
  crowd: number;
  push: number;
  /** Words and cards that marks keep clear of. */
  busy: readonly Box[];
}

const ROUNDS = 260;
const EDGE = 10;
/** Names stand under the marks, so marks need more room above each other than beside. */
const SQUASH = 0.72;

/** Moves marks apart until none covers another, each staying as near to its point as it can. */
export function spreadMarks<T extends MapMark>(marks: readonly T[], { width, bottom, gap, crowd, push, busy }: SpreadOptions): Array<T & { x: number; y: number }> {
  // Neighbours start out further apart the way they lie, so that north stays north.
  const placed = marks.map((mark) => {
    const near = marks.filter((other) => Math.hypot(other.anchorX - mark.anchorX, other.anchorY - mark.anchorY) < crowd);
    const middle = (key: "anchorX" | "anchorY") => near.reduce((sum, other) => sum + other[key], 0) / near.length;
    return {
      ...mark,
      x: mark.anchorX + push * (mark.anchorX - middle("anchorX")),
      y: mark.anchorY + push * (mark.anchorY - middle("anchorY")),
    };
  });
  for (let round = 0; round < ROUNDS; round += 1) {
    placed.forEach((mark, index) => {
      for (const other of placed.slice(index + 1)) {
        const across = other.x - mark.x;
        const down = (other.y - mark.y) * SQUASH;
        const distance = Math.hypot(across, down) || 0.01;
        const wanted = mark.radius + other.radius + gap;
        if (distance >= wanted) continue;
        const share = (wanted - distance) / 2 / distance;
        mark.x -= across * share;
        mark.y -= down * share;
        other.x += across * share;
        other.y += down * share;
      }
      mark.x += (mark.anchorX - mark.x) * 0.02;
      mark.y += (mark.anchorY - mark.y) * 0.02;
      const edge = mark.radius + EDGE;
      mark.x = Math.min(width - edge, Math.max(edge, mark.x));
      mark.y = Math.min(bottom - edge, Math.max(edge, mark.y));
      for (const box of busy) {
        if (mark.x <= box.left - edge || mark.x >= box.right + edge || mark.y <= box.top - edge || mark.y >= box.bottom + edge) continue;
        // Out by the shortest way: down, or towards the middle of the map.
        const down = box.bottom + edge - mark.y;
        const onRight = box.left > width / 2;
        const aside = onRight ? mark.x - box.left + edge : box.right + edge - mark.x;
        if (aside < down) mark.x += (onRight ? -0.5 : 0.5) * aside;
        else mark.y += down * 0.5;
      }
    });
  }
  return placed;
}
