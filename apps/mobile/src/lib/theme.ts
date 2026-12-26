import { useEffect, useSyncExternalStore } from "react";
import { DefaultTheme, type Theme } from "expo-router/react-navigation";
import { Uniwind } from "uniwind";

import { CSS_COLORS, type ColorRole, type Ground, groundAt, pageColors } from "@/design/ground";
import { HILL_INK } from "@/design/hill-light";
import { CHENGDU, type Spot } from "@/design/sun";

export type PageColors = Record<ColorRole, string>;

/** Every page lies in the light over one home: that of the fan's own panda, or Chengdu. */
let ground: Ground = groundAt(Date.now(), CHENGDU);
let colors: PageColors = pageColors(ground);
const listeners = new Set<() => void>();

const isNight = () => ground.ink === HILL_INK.light;

function paint() {
  const theme = isNight() ? "dark" : "light";
  Uniwind.setTheme(theme);
  Uniwind.updateCSSVariables(theme, Object.fromEntries(CSS_COLORS.map(([name, role]) => [`--color-${name}`, colors[role]])));
}
paint();

function shine(spot: Spot) {
  const next = groundAt(Date.now(), spot);
  if (next.tones[0] === ground.tones[0]) return;
  ground = next;
  colors = pageColors(next);
  paint();
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function usePageColors(): PageColors {
  return useSyncExternalStore(subscribe, () => colors, () => colors);
}

/** Keeps the pages in the light over `spot`. */
export function useLightOf(spot: Spot): { night: boolean; navigation: Theme } {
  const { lat, lng } = spot;
  useEffect(() => {
    const follow = () => shine({ lat, lng });
    follow();
    const timer = setInterval(follow, 60_000);
    return () => clearInterval(timer);
  }, [lat, lng]);
  const { background, label, separator, tint } = usePageColors();
  return {
    night: isNight(),
    navigation: { ...DefaultTheme, dark: isNight(), colors: { background, border: separator, card: background, notification: label, primary: tint, text: label } },
  };
}
