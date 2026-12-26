import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

// Curved edges between two grounds. Each reaches one point into the next, so no line of light shows between them.
const EDGE = {
  /** The top of the hill in front and of the page on it. */
  front: { height: 40, path: "M0 41V22C60 4 120 2 190 12S330 34 390 16V41Z" },
  rise: { height: 44, path: "M0 45V14C70 -6 150 4 220 20S340 40 390 22V45Z" },
  fall: { height: 44, path: "M0 45V26C60 42 130 34 200 18S330 -4 390 12V45Z" },
  /** Hangs from the ground above, over the top of a photo. */
  over: { height: 34, path: "M0 -1H390V10C330 34 250 30 180 18S50 4 0 26Z" },
} as const;

export function Ridge({ edge, color, style }: { edge: keyof typeof EDGE; color: string; style?: StyleProp<ViewStyle> }) {
  const { height, path } = EDGE[edge];
  return (
    <Svg style={[styles.edge, { height }, style]} viewBox={`0 0 390 ${height}`} preserveAspectRatio="none" pointerEvents="none" aria-hidden>
      <Path d={path} fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({ edge: { position: "absolute", left: 0, right: 0, width: "100%" } });
