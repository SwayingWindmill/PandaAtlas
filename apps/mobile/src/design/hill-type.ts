import type { TextStyle } from "react-native";

/** Glow Sans, cut down to the 6,763 characters of GB 2312 and those in the pandas' records. One weight per file, so no style asks for another. */
export const HILL_FONTS = {
  GlowName: require("../../assets/fonts/glow-name.otf"),
  GlowText: require("../../assets/fonts/glow-text.otf"),
  GlowSmall: require("../../assets/fonts/glow-small.otf"),
};

const face = (fontFamily: keyof typeof HILL_FONTS, fontSize: number, lineHeight: number): TextStyle => ({ fontFamily, fontSize, lineHeight });

export const HILL_TYPE = {
  /** A place or a question, written on the sky. */
  title: { ...face("GlowName", 40, 46), letterSpacing: -0.8 },
  /** A name on the hills: whose face it is, who the relatives are. */
  name: face("GlowName", 26, 32),
  /** The story of a panda. */
  story: { ...face("GlowText", 28, 40), letterSpacing: -0.3 },
  /** Something to press. */
  action: face("GlowText", 20, 26),
  line: face("GlowText", 17, 24),
  body: face("GlowSmall", 17, 26),
  small: face("GlowSmall", 15, 22),
} as const satisfies Record<string, TextStyle>;
