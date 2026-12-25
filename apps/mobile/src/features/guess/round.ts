import { useSyncExternalStore } from "react";

// The 认脸 question being asked, counted from when the app opened. The home page shows the same question's photo.
let round = 1;
const listeners = new Set<() => void>();

export function nextRound(): void {
  round += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRound(): number {
  return useSyncExternalStore(subscribe, () => round, () => round);
}
