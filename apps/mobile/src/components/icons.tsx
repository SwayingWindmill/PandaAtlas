import type { ReactNode } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { useColors } from "@/lib/theme";

const DRAWN = {
  bell: <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />,
  find: <><Circle cx={10.5} cy={10.5} r={6.5} /><Path d="m15.5 15.5 5 5" /></>,
  live: <><Rect x={3} y={6} width={18} height={13} rx={3} /><Path d="m10.5 9.8 4.2 2.7-4.2 2.7z" /></>,
  book: <Path d="M12 6C10 4.5 7 4 3.5 4.3v14C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.7v-14C17 4 14 4.5 12 6zM12 6v14" />,
  send: <Path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 13v7h14v-7" />,
  home: <Path d="M4 11 12 4l8 7v9h-5.5v-5h-5v5H4z" />,
  panda: <><Path d="M6 8.5A3 3 0 1 1 9 5.2M18 8.5A3 3 0 1 0 15 5.2" /><Circle cx={12} cy={13} r={8} /><Path d="M8.8 12.2v1.3M15.2 12.2v1.3M12 16v.5" /></>,
  eyes: <Path d="M9.5 6.5C6.5 6 3.8 9 3.5 12.5c-.2 3 2.5 4.5 4.5 2.7 1-.9 1-2.2 2-3.7 1.3-2 1.7-4.6-.5-5zM14.5 6.5c3-.5 5.7 2.5 6 6 .2 3-2.5 4.5-4.5 2.7-1-.9-1-2.2-2-3.7-1.3-2-1.7-4.6.5-5z" />,
  play: <Path d="M7 4.5v15l12-7.5z" />,
  pause: <Path d="M8 5v14M16 5v14" />,
  pin: <><Path d="M12 21c4.5-5 7-8.3 7-11.3A7 7 0 0 0 5 9.7C5 12.7 7.5 16 12 21z" /><Circle cx={12} cy={9.8} r={2.4} /></>,
  me: <><Circle cx={12} cy={8} r={4} /><Path d="M4.5 20c.8-4.3 3.7-6.5 7.5-6.5s6.7 2.2 7.5 6.5" /></>,
  back: <Path d="M15 4.5 7.5 12l7.5 7.5" />,
  go: <Path d="m9 5 7 7-7 7" />,
  heart: <Path d="M12 20C6 15.5 3.5 12.5 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 3.5-2.5 6.5-8.5 11z" />,
  gear: <><Path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><Circle cx={15} cy={7} r={2} /><Circle cx={9} cy={17} r={2} /></>,
  ticket: <Path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 6v2M14 11v2M14 16v2" />,
} as const satisfies Record<string, ReactNode>;

export type IconName = keyof typeof DRAWN;

export function Icon({ name, size = 26, color, filled = false, bold = false }: { name: IconName; size?: number; color?: string; filled?: boolean; bold?: boolean }) {
  const { ink } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? (color ?? ink) : "none"} stroke={color ?? ink} strokeWidth={bold ? 2.6 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {DRAWN[name]}
    </Svg>
  );
}
