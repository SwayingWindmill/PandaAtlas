import type { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { useColors } from "@/lib/theme";

/** `body` is filled where a sign is switched on, `line` is drawn over it. */
interface Sign {
  body?: ReactNode;
  line: ReactNode;
}

const BELL = <Path d="M12 3.6c-3.5 0-5.7 2.6-5.7 6v3.2L4.6 16.6h14.8L17.7 12.8V9.6c0-3.4-2.2-6-5.7-6z" />;
const LIVE = <Rect x={3} y={5.5} width={18} height={12.5} rx={3.5} />;
const LEFT_PAGE = <Path d="M12 6.3C9.8 4.7 6.9 4.3 3.5 4.7v13.1c3.4-.4 6.3 0 8.5 1.7z" />;
const HOUSE = <Path d="M4.2 10.8 12 4l7.8 6.8v7.4a1.8 1.8 0 0 1-1.8 1.8H6a1.8 1.8 0 0 1-1.8-1.8z" />;
const HEAD = <Path d="M12 5.5c4.7 0 8.2 3 8.2 7.2S16.7 20 12 20s-8.2-3.1-8.2-7.3S7.3 5.5 12 5.5z" />;
const PIN = <Path d="M12 21c4.3-4.7 6.8-8 6.8-11.2A6.8 6.8 0 0 0 5.2 9.8C5.2 13 7.7 16.3 12 21z" />;
const HEART = <Path d="M12 20C6.2 15.7 3.6 12.7 3.6 9.2A4.5 4.5 0 0 1 12 7.1a4.5 4.5 0 0 1 8.4 2.1c0 3.5-2.6 6.5-8.4 10.8z" />;
const TICKET = <Path d="M3.5 7.2c0-.7.5-1.2 1.2-1.2h14.6c.7 0 1.2.5 1.2 1.2v2.6a2.2 2.2 0 0 0 0 4.4v2.6c0 .7-.5 1.2-1.2 1.2H4.7c-.7 0-1.2-.5-1.2-1.2v-2.6a2.2 2.2 0 0 0 0-4.4z" />;
const PICTURE = <Rect x={3.6} y={5} width={16.8} height={14} rx={3} />;
const CAKE = <Path d="M4 13.2c0-1.3 1-2.3 2.3-2.3h11.4c1.3 0 2.3 1 2.3 2.3V20H4z" />;
const SHEET = <Path d="M4 7.5C4 6.4 4.9 5.5 6 5.5h12c1.1 0 2 .9 2 2V18c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2z" />;
const ENVELOPE = <Rect x={3.2} y={5.5} width={17.6} height={13} rx={2.6} />;
const PAPER = <Path d="M6 3.8h8.2L18.5 8v10.7c0 .9-.7 1.6-1.6 1.6H6.9c-.9 0-1.6-.7-1.6-1.6V5.4c0-.9.7-1.6 1.6-1.6z" />;
const SHIELD = <Path d="M12 3.5 5 6v5.5c0 4.3 2.8 7.3 7 9 4.2-1.7 7-4.7 7-9V6z" />;
const MAP = <Path d="M3.7 6.6 9 4.3l6 2.4 5.3-2.3v13L15 19.7l-6-2.4-5.3 2.3z" />;
const PAW = <Path d="M12 11.3c2.6 0 5.3 2.7 5.3 5.3 0 1.7-1.2 2.7-2.7 2.7-1 0-1.7-.4-2.6-.4s-1.6.4-2.6.4c-1.5 0-2.7-1-2.7-2.7 0-2.6 2.7-5.3 5.3-5.3z" />;
const TRAIN = <Rect x={5.5} y={3.5} width={13} height={13.5} rx={3.5} />;
const BUS = <Rect x={4} y={5} width={16} height={12.5} rx={3} />;
const CAMERA = <Path d="M4 8.5h3.5L9 6h6l1.5 2.5H20v10H4z" />;
const MOON = <Path d="M20 14.3A8.3 8.3 0 1 1 9.7 4a6.7 6.7 0 0 0 10.3 10.3z" />;
const KEY = <Circle cx={8} cy={15.5} r={4.5} />;
const CAN = <Path d="M6.5 7.5h11l-.8 11c-.1 1-.8 1.7-1.8 1.7H9.1c-1 0-1.7-.7-1.8-1.7z" />;

const SIGNS = {
  bell: { body: BELL, line: <>{BELL}<Path d="M9.9 19.7c.5.7 1.2 1.1 2.1 1.1s1.6-.4 2.1-1.1" /></> },
  find: { body: <Circle cx={10.7} cy={10.7} r={6.6} />, line: <><Circle cx={10.7} cy={10.7} r={6.6} /><Path d="m15.7 15.7 4.5 4.5" /></> },
  live: { body: LIVE, line: <>{LIVE}<Path d="m10.3 9.1 4.2 2.65-4.2 2.65zM8.5 21h7" /></> },
  book: { body: LEFT_PAGE, line: <>{LEFT_PAGE}<Path d="M12 6.3c2.2-1.6 5.1-2 8.5-1.6v13.1c-3.4-.4-6.3 0-8.5 1.7" /></> },
  send: { body: <Path d="M4.8 11.5h14.4V18c0 1.2-.9 2.2-2.2 2.2H7c-1.3 0-2.2-1-2.2-2.2z" />, line: <Path d="M12 15V3.7M8 7.5l4-3.8 4 3.8M7.8 11.5H7c-1.3 0-2.2.9-2.2 2.2V18c0 1.3.9 2.2 2.2 2.2h10c1.3 0 2.2-.9 2.2-2.2v-4.3c0-1.3-.9-2.2-2.2-2.2h-.8" /> },
  home: { body: HOUSE, line: <>{HOUSE}<Path d="M9.5 20v-4a2.5 2.5 0 0 1 5 0v4" /></> },
  panda: { body: HEAD, line: <>{HEAD}<Path d="M4.7 9.6A2.9 2.9 0 1 1 9 6M19.3 9.6A2.9 2.9 0 1 0 15 6" /><Ellipse cx={8.8} cy={12.5} rx={0.9} ry={1.3} /><Ellipse cx={15.2} cy={12.5} rx={0.9} ry={1.3} /><Path d="M11.2 15.8h1.6" /></> },
  eyes: {
    body: <Path d="M9.5 6.5C6.5 6 3.8 9 3.5 12.5c-.2 3 2.5 4.5 4.5 2.7 1-.9 1-2.2 2-3.7 1.3-2 1.7-4.6-.5-5zM14.5 6.5c3-.5 5.7 2.5 6 6 .2 3-2.5 4.5-4.5 2.7-1-.9-1-2.2-2-3.7-1.3-2-1.7-4.6.5-5z" />,
    line: <Path d="M9.5 6.5C6.5 6 3.8 9 3.5 12.5c-.2 3 2.5 4.5 4.5 2.7 1-.9 1-2.2 2-3.7 1.3-2 1.7-4.6-.5-5zM14.5 6.5c3-.5 5.7 2.5 6 6 .2 3-2.5 4.5-4.5 2.7-1-.9-1-2.2-2-3.7-1.3-2-1.7-4.6.5-5z" />,
  },
  photo: { body: PICTURE, line: <>{PICTURE}<Path d="m4 16.5 4.5-4.200 3.600 3.300 3-2.700 5 4.300" /><Circle cx={15.6} cy={9.4} r={1.4} /></> },
  play: { body: <Path d="M7.5 4.8v14.4L19 12z" />, line: <Path d="M7.5 4.8v14.4L19 12z" /> },
  pause: { line: <Path d="M8.5 5.5v13M15.5 5.5v13" /> },
  pin: { body: PIN, line: <>{PIN}<Circle cx={12} cy={9.8} r={2.3} /></> },
  me: { body: <Circle cx={12} cy={8} r={4} />, line: <><Circle cx={12} cy={8} r={4} /><Path d="M4.8 20c.7-4 3.5-6 7.2-6s6.5 2 7.2 6" /></> },
  back: { line: <Path d="M14.5 5 7.5 12l7 7" /> },
  arrow: { line: <Path d="M4 12h15.5M13.5 6l6 6-6 6" /> },
  cross: { line: <Path d="M6 6l12 12M18 6 6 18" /> },
  again: { line: <Path d="M20 11a8 8 0 0 0-14.3-4L3.8 9M3.8 4.5V9h4.5M4 13a8 8 0 0 0 14.3 4l1.9-2M20.2 19.5V15h-4.5" /> },
  globe: { line: <><Circle cx={12} cy={12} r={8.5} /><Path d="M3.5 12h17M12 3.5c5 5.5 5 11.5 0 17M12 3.5c-5 5.5-5 11.5 0 17" /></> },
  list: { line: <><Path d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20" /><Circle cx={5} cy={6.5} r={0.9} /><Circle cx={5} cy={12} r={0.9} /><Circle cx={5} cy={17.5} r={0.9} /></> },
  /** Where the fan is. */
  here: { body: <Circle cx={12} cy={12} r={6.5} />, line: <><Circle cx={12} cy={12} r={6.5} /><Circle cx={12} cy={12} r={1.6} /><Path d="M12 2.8v2.7M12 18.5v2.7M2.8 12h2.7M18.5 12h2.7" /></> },
  go: { line: <Path d="m9.5 6 6 6-6 6" /> },
  close: { line: <Path d="M6 6l12 12M18 6 6 18" /> },
  heart: { body: HEART, line: HEART },
  gear: { body: <><Circle cx={15} cy={7.2} r={2.4} /><Circle cx={9} cy={16.8} r={2.4} /></>, line: <><Path d="M4 7.2h8.6M17.4 7.2H20M4 16.8h2.6M11.4 16.8H20" /><Circle cx={15} cy={7.2} r={2.4} /><Circle cx={9} cy={16.8} r={2.4} /></> },
  ticket: { body: TICKET, line: <>{TICKET}<Path d="M14.5 6.2v1.6M14.5 11.2v1.6M14.5 16.2v1.6" /></> },
  /** How long it has been here. */
  sun: { body: <Circle cx={12} cy={12} r={4} />, line: <><Circle cx={12} cy={12} r={4} /><Path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M18.2 5.8l-1.4 1.4M7.2 16.8l-1.4 1.4" /></> },
  /** When it rests. */
  moon: { body: MOON, line: MOON },
  cake: { body: CAKE, line: <>{CAKE}<Path d="M4 15.2c1.3 1.3 2.7 1.3 4 0 1.3 1.3 2.7 1.3 4 0 1.3 1.3 2.7 1.3 4 0 1.3 1.3 2.7 1.3 4 0M12 10.9V7.5M12 3.5c1 1.1 1.1 2.2 0 2.7-1.1-.5-1-1.6 0-2.7z" /></> },
  day: { body: SHEET, line: <>{SHEET}<Path d="M4 10h16M8.3 3.7v3.3M15.7 3.7v3.3M11 13.2h2v3.3" /></> },
  sound: { body: <Path d="M4 9.5h3.3L12 5.5v13l-4.7-4H4z" />, line: <Path d="M4 9.5h3.3L12 5.5v13l-4.7-4H4zM15.3 9.3c1.5 1.6 1.5 3.8 0 5.4M18 7c2.8 2.9 2.8 7.1 0 10" /> },
  paw: { body: PAW, line: <>{PAW}<Ellipse cx={6.2} cy={11} rx={1.5} ry={2} /><Ellipse cx={9.7} cy={6.8} rx={1.5} ry={2.1} /><Ellipse cx={14.3} cy={6.8} rx={1.5} ry={2.1} /><Ellipse cx={17.8} cy={11} rx={1.5} ry={2} /></> },
  map: { body: MAP, line: <>{MAP}<Path d="M9 4.3v13M15 6.7v13" /></> },
  train: { body: TRAIN, line: <>{TRAIN}<Path d="M5.5 11h13M8.5 17l-2 3.5M15.5 17l2 3.5M9 14h.01M15 14h.01" /></> },
  bus: { body: BUS, line: <>{BUS}<Path d="M4 12h16M7.5 17.5V20M16.5 17.5V20M8 14.8h.01M16 14.8h.01" /></> },
  camera: { body: CAMERA, line: <>{CAMERA}<Circle cx={12} cy={13} r={3.2} /></> },
  done: { line: <Path d="m5 12.5 4.5 4.5L19 7.5" /> },
  key: { body: KEY, line: <>{KEY}<Path d="m11.3 12.3 8.2-8.2M16.2 7.4l2.6 2.6M13.8 9.8l1.7 1.7" /></> },
  letter: { body: ENVELOPE, line: <>{ENVELOPE}<Path d="m4 7.5 8 6 8-6" /></> },
  paper: { body: PAPER, line: <>{PAPER}<Path d="M8.7 11.5h6.5M8.7 15.2h6.5" /></> },
  shield: { body: SHIELD, line: <>{SHIELD}<Path d="m9 12 2.2 2.2L15.3 10" /></> },
  clear: { body: CAN, line: <>{CAN}<Path d="M4.5 7.5h15M9.5 7.5V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2v2.3" /></> },
  chart: { body: <Path d="M4 20V13h4.5v7zM15.5 20V5H20v15z" />, line: <Path d="M4 20v-7h4.5v7M9.8 20V9h4.5v11M15.5 20V5H20v15M3 20h18" /> },
  out: { body: <Path d="M11 4H6.5C5.1 4 4 5.1 4 6.5v11C4 18.9 5.1 20 6.5 20H11z" />, line: <Path d="M11 4H6.5C5.1 4 4 5.1 4 6.5v11C4 18.9 5.1 20 6.5 20H11M10 12h10M16.3 8.3 20 12l-3.7 3.7" /> },
  twig: { body: <Path d="M12.5 11C15 6.5 18.5 5 21 5c-.5 3-3.5 6-8.5 6zM11 15.5C8.5 11 5.5 10 3 10c.5 3 3.5 5.7 8 5.5z" />, line: <Path d="M12.5 11C15 6.5 18.5 5 21 5c-.5 3-3.5 6-8.5 6zM11 15.5C8.5 11 5.5 10 3 10c.5 3 3.5 5.7 8 5.5zM13 3.5c-.5 5.5-1 11-2.5 17" /> },
} as const satisfies Record<string, Sign>;

export type IconName = keyof typeof SIGNS;

/** `bold` is where one is, `filled` is what is switched on. */
export function Icon({ name, size = 26, color, filled = false, bold = false }: { name: IconName; size?: number; color?: string; filled?: boolean; bold?: boolean }) {
  const { ink } = useColors();
  const sign: Sign = SIGNS[name];
  const drawn = color ?? ink;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {sign.body ? <G fill={drawn} fillOpacity={filled ? 1 : 0}>{sign.body}</G> : null}
      <G fill="none" stroke={drawn} strokeWidth={bold ? 2.4 : 1.7} strokeLinecap="round" strokeLinejoin="round">{sign.line}</G>
    </Svg>
  );
}
