import type { Panda } from "@/features/roster/roster";

export const ROUND = 3;
const OPTIONS = 4;

/** The same shuffle for the same seed, on every phone. */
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

/** The faces of a day, the same for every fan. `round` counts on when a fan wants more than the first ones. */
export function facesOf(day: string, round: number, pandas: readonly Panda[]): Panda[] {
  const all = shuffled([...pandas].sort((a, b) => a.id.localeCompare(b.id)), day);
  return Array.from({ length: Math.min(ROUND, all.length) }, (_, index) => all[(round * ROUND + index) % all.length]!);
}

/** Who it could be: the panda itself among others, none of which has nearly its face. */
export function optionsFor(answer: Panda, pandas: readonly Panda[], seed: string, alike: readonly string[] = []): Panda[] {
  const others = shuffled(pandas.filter((panda) => panda.id !== answer.id && !alike.includes(panda.slug)), seed + answer.id).slice(0, OPTIONS - 1);
  return shuffled([answer, ...others], answer.id + seed);
}
