import { useEffect, useSyncExternalStore } from "react";
import { DefaultTheme, type Theme } from "expo-router/react-navigation";
import { Uniwind } from "uniwind";

import { type Colors, PALETTE } from "@/design/colors";
import { CHENGDU, type Spot, isNight } from "@/design/sun";

/** It is day or night in the app as it is over one home: that of the fan's own panda, or Chengdu. */
let night = isNight(Date.now(), CHENGDU);
const listeners = new Set<() => void>();
Uniwind.setTheme(night ? "dark" : "light");

function look(spot: Spot) {
  const next = isNight(Date.now(), spot);
  if (next === night) return;
  night = next;
  Uniwind.setTheme(night ? "dark" : "light");
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read = () => PALETTE[night ? "dark" : "light"];

export function useColors(): Colors {
  return useSyncExternalStore(subscribe, read, read);
}

/** Keeps the app in the light over `spot`. */
export function useLightOf({ lat, lng }: Spot): { night: boolean; navigation: Theme } {
  useEffect(() => {
    const follow = () => look({ lat, lng });
    follow();
    const timer = setInterval(follow, 60_000);
    return () => clearInterval(timer);
  }, [lat, lng]);
  const { page, ink, line } = useColors();
  return {
    night: page === PALETTE.dark.page,
    navigation: { ...DefaultTheme, dark: page === PALETTE.dark.page, colors: { background: page, border: line, card: page, notification: ink, primary: ink, text: ink } },
  };
}
