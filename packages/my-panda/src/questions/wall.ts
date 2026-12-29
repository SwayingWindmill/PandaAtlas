/** The same shuffle for the same seed, everywhere. */
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  const random = () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) + 0x9e3779b9;
    return ((state ^ (state >>> 13)) >>> 0) / 2 ** 32;
  };
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** As many of the first ones are about what is seen at once: there the known ones lie closer together. */
const FIRST = 24;

/** The faces a fan knows, spread out among those still to be met, the last one found first. */
export function faceWall<P>(known: readonly P[], unknown: readonly P[]): { panda: P; lit: boolean }[] {
  const [lit, dark] = [[...known], shuffled(unknown, "wall")];
  const chance = shuffled(Array.from({ length: 20 }, (_, at) => at), "spread");
  return Array.from({ length: known.length + unknown.length }, (_, at) => {
    const often = at < FIRST ? 10 : 4;
    const next = lit.length > 0 && (dark.length === 0 || chance[at % chance.length]! < often) ? lit.shift() : undefined;
    return next ? { panda: next, lit: true } : { panda: (dark.shift() ?? lit.shift())!, lit: false };
  });
}
