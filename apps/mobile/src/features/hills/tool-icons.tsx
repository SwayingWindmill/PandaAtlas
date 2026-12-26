import Svg, { Circle, Path } from "react-native-svg";

const line = { fill: "none", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function FindIcon({ color }: { color: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24" aria-hidden>
      <Circle cx={10.5} cy={10.5} r={6.5} stroke={color} {...line} />
      <Path d="m15.5 15.5 5 5" stroke={color} {...line} />
    </Svg>
  );
}

/** Three rows of hills. */
export function OrderIcon({ color }: { color: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24" aria-hidden>
      <Path d="M3 8c3-3 6-3 9 0s6 3 9 0M3 14c3-3 6-3 9 0s6 3 9 0M3 20c3-3 6-3 9 0s6 3 9 0" stroke={color} {...line} />
    </Svg>
  );
}

/** A board on a post. */
export function SignpostIcon({ color }: { color: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24" aria-hidden>
      <Path d="M3.5 5H16l4.5 4.5L16 14H3.5zM10.5 14v7.5" stroke={color} {...line} />
    </Svg>
  );
}
