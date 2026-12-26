import { HILL_INK } from "@/design/hill-light";

import { type Lab, type Spot, blend, lightAt, toHex, toLab } from "./sun";

const BLACK: Lab = [0, 0, 0];
const WHITE = toLab([1, 1, 1]);

export interface Ground {
  /** Three hills behind each other, the first the colour of the hill in front. */
  tones: readonly [string, string, string];
  ink: string;
}

/** The colours of a page that lies on a hill, by the light there now. */
export function groundAt(ms: number, spot: Spot): Ground {
  const { hill } = lightAt(ms, spot);
  const front: Lab = [hill[0] * 0.9, hill[1], hill[2]];
  return {
    tones: [toHex(front), toHex(blend(front, BLACK, 0.09)), toHex(blend(front, WHITE, 0.09))],
    ink: front[0] < 0.6 ? HILL_INK.light : HILL_INK.dark,
  };
}
