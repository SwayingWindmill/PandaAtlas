import { shuffled } from "@zhipanda/my-panda/questions";

import type { Panda } from "@/features/roster/roster";

const ROUND = 3;
const OPTIONS = 4;

/** The faces of a day, the same for every fan. `round` counts on when a fan wants more than the first ones. */
export function facesOf(day: string, round: number, pandas: readonly Panda[]): Panda[] {
  const all = shuffled([...pandas].sort((a, b) => a.id.localeCompare(b.id)), day);
  return Array.from({ length: Math.min(ROUND, all.length) }, (_, index) => all[(round * ROUND + index) % all.length]!);
}

/** Who it could be: the panda itself among others. */
export function optionsFor(answer: Panda, pandas: readonly Panda[], seed: string, options = OPTIONS): Panda[] {
  const others = shuffled(pandas.filter((panda) => panda.id !== answer.id), seed + answer.id).slice(0, options - 1);
  return shuffled([answer, ...others], answer.id + seed);
}
