import { DefaultTheme, type Theme } from "expo-router/react-navigation";
import { useColorScheme } from "react-native";

import { type Colors, PALETTE } from "@/design/colors";

export const useNight = () => useColorScheme() === "dark";

export function useColors(): Colors {
  return PALETTE[useNight() ? "dark" : "light"];
}

export function useNavigationTheme(): Theme {
  const dark = useNight();
  const { page, ink, line } = useColors();
  return { ...DefaultTheme, dark, colors: { background: page, border: line, card: page, notification: ink, primary: ink, text: ink } };
}
