import Svg, { G, Path } from "react-native-svg";

import { FACE } from "@/design/colors";
import { useColors } from "@/lib/theme";

import { PICTURES } from "./pictures";

const WIDE = 222;
const TALL = 204;
/** The patches of every picture are drawn this far apart, around the middle of a field of 200 by 120. */
const DRAWN_APART = 92;
const FIELD = { x: 11, y: 32 };

const HEAD = "M111 0C160 0 196 22 211 66C221 96 224 124 212 152C196 188 158 204 111 204C64 204 26 188 10 152C-2 124 1 96 11 66C26 22 62 0 111 0Z";
/** The same for all, so it gives nobody away. Without it two patches on white are a pig's nose. */
const NOSE = "M98 146C102 143.5 120 143.5 124 146C127 148.5 124 155 119 158.5C114 161.5 108 161.5 103 158.5C98 155 95 148.5 98 146Z";

export const faceHeight = (width: number) => (width * TALL) / WIDE;
/** How far apart the patches are on a face this wide, and how far below its top. */
export const apartOn = (width: number) => (DRAWN_APART / WIDE) * width;
export const eyesBelowTop = (width: number) => ((FIELD.y + 60) / WIDE) * width;

/** A panda's mark: a white face that only its own eye patches tell from any other. `hidden` is one not found yet. */
export function EyeFace({ slug, width, hidden = false }: { slug?: string; width: number; hidden?: boolean }) {
  const { soft } = useColors();
  const picture = slug === undefined ? undefined : PICTURES[slug];
  return (
    <Svg aria-hidden width={width} height={faceHeight(width)} viewBox={`-2 -2 ${WIDE + 4} ${TALL + 4}`}>
      {hidden ? <Path d={HEAD} fill="none" stroke={soft} strokeWidth={5} strokeDasharray="14 12" /> : <Path d={HEAD} fill={FACE.fur} />}
      {hidden || !picture ? null : (
        <>
          <G transform={`translate(${FIELD.x} ${FIELD.y})`}>
            <Path d={picture.eyes.path} fill={FACE.patch} />
          </G>
          <Path d={NOSE} fill={FACE.patch} />
        </>
      )}
    </Svg>
  );
}
