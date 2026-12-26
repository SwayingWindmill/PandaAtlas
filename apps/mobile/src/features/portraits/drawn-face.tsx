import { useId } from "react";
import Svg, { Defs, G, LinearGradient, Path, Stop } from "react-native-svg";

import { FACE } from "@/design/colors";
import { useColors } from "@/lib/theme";

import { PICTURES } from "./pictures";

/** Every face is drawn in this field, in which its eyes lie 100 apart around 0, 0. The widest ears and the shadow stay inside. */
const FIELD = { left: -172, top: -212, width: 344, height: 372 };
const EYES_APART = 100;

/** A face nobody has found yet. */
const HEAD = "M0 -132C70 -132 128 -78 132 -10C136 66 78 124 0 124C-78 124 -136 66 -132 -10C-128 -78 -70 -132 0 -132Z";
const EARS = "M-126 -88C-152 -114 -150 -160 -122 -174C-94 -188 -62 -172 -52 -146M126 -88C152 -114 150 -160 122 -174C94 -188 62 -172 52 -146";
/** Around its middle, the same for all. */
const NOSE = "M-14 -6C-10 -9 10 -9 14 -6C17 -3 14 4 8.5 8C3.5 11 -3.5 11 -8.5 8C-14 4 -17 -3 -14 -6Z";

/** How the shadow of a face falls: ever wider and fainter, so its edge is soft. */
const CAST = [34, 30, 26, 22, 18, 14, 10, 6, 2];

export const faceHeight = (width: number) => (width * FIELD.height) / FIELD.width;
/** How far apart the eyes are on a face this wide, and how far below its top. */
export const apartOn = (width: number) => (EYES_APART / FIELD.width) * width;
export const eyesBelowTop = (width: number) => (-FIELD.top / FIELD.width) * width;

/** A panda's own face, cut out of black and white paper: its ears, its head and its eye patches. Without a `slug` it is one not found yet. */
export function DrawnFace({ slug, width }: { slug?: string; width: number }) {
  const { soft } = useColors();
  const face = slug === undefined ? undefined : PICTURES[slug]?.face;
  const id = useId().replace(/\W/g, "_");
  return (
    <Svg aria-hidden width={width} height={faceHeight(width)} viewBox={`${FIELD.left} ${FIELD.top} ${FIELD.width} ${FIELD.height}`}>
      {face ? (
        <>
          <Defs>
            <LinearGradient id={`${id}f`} x1={0} y1={-130} x2={0} y2={130} gradientUnits="userSpaceOnUse">
              <Stop offset={0.35} stopColor={FACE.fur} />
              <Stop offset={1} stopColor={FACE.furLow} />
            </LinearGradient>
            <LinearGradient id={`${id}p`} x1={0} y1={-190} x2={0} y2={60} gradientUnits="userSpaceOnUse">
              <Stop offset={0} stopColor={FACE.patch} />
              <Stop offset={1} stopColor={FACE.patchLow} />
            </LinearGradient>
          </Defs>
          <G transform="translate(3 11)" fill={FACE.cast} stroke={FACE.cast} strokeLinejoin="round">
            {CAST.map((spread) => <Path key={spread} d={face.head + face.ears} strokeWidth={spread} fillOpacity={0.036} strokeOpacity={0.036} />)}
          </G>
          <Path d={face.head} fill={`url(#${id}f)`} />
          <Path d={face.ears + face.eyes} fill={`url(#${id}p)`} />
          <G transform={`translate(${face.nose[0]} ${face.nose[1]}) scale(1.3)`}>
            <Path d={NOSE} fill={FACE.patch} />
          </G>
        </>
      ) : (
        <Path d={HEAD + EARS} fill="none" stroke={soft} strokeWidth={6} strokeDasharray="16 13" />
      )}
    </Svg>
  );
}
