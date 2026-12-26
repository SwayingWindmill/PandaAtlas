import { crowdSize } from "./land";

/** Whose face to look for next: one not yet known, while there is one, and not the last one again. */
export function nextFace(ids: readonly string[], known: ReadonlySet<string>, last: string | null, random: () => number = Math.random): number {
  const all = ids.map((id, index) => ({ id, index })).filter(({ id }) => id !== last);
  const fresh = all.filter(({ id }) => !known.has(id));
  const pool = fresh.length > 0 ? fresh : all;
  return pool[Math.floor(random() * pool.length)]?.index ?? 0;
}

/** The crowd a face hides in, the target somewhere among them. */
export function crowdFor(count: number, target: number, round: number, random: () => number = Math.random): number[] {
  const { across, down } = crowdSize(round);
  const others = Array.from({ length: count }, (_, index) => index).filter((index) => index !== target);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j]!, others[i]!];
  }
  const crowd = others.slice(0, across * down - 1);
  crowd.splice(Math.floor(random() * (crowd.length + 1)), 0, target);
  return crowd;
}
