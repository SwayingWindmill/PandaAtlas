import { type FacePhoto, FACE_UNITS, eyePath, eyesBox } from "@zhipanda/my-panda/questions";
import { Image } from "expo-image";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { PINK } from "@/design/colors";
import { HEROES } from "@/features/portraits/heroes";

const MEDIA = "https://www.zhipanda.com/media/pandas/photos";
const DrawnPath = Animated.createAnimatedComponent(Path);
/** Longer than the way around any patch. */
const AROUND = 1300;

export const photoSource = (slug: string, { file }: FacePhoto): string | number | undefined => (file ? `${MEDIA}/${file}.webp` : HEROES[slug]?.photo);

/** The two patches, drawn on the photo they were traced from as one looks. */
export function Outline({ photo, size, wait = 100 }: { photo: FacePhoto; size: number; wait?: number }) {
  const still = useReducedMotion();
  const drawn = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    drawn.set(withDelay(wait, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })));
  }, [drawn, wait]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: (1 - drawn.get()) * AROUND }));
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${FACE_UNITS} ${FACE_UNITS}`} aria-hidden>
      <DrawnPath d={eyePath(photo)} fill="none" stroke={PINK.flat} strokeWidth={13} strokeLinejoin="round" strokeDasharray={[AROUND, AROUND]} animatedProps={props} />
    </Svg>
  );
}

/** The two patches alone. */
export function Patches({ photo, size, color }: { photo: FacePhoto; size: number; color: string }) {
  const [left, top, side] = eyesBox(photo);
  return (
    <Svg width={size} height={size} viewBox={`${left} ${top} ${side} ${side}`} aria-hidden>
      <Path d={eyePath(photo)} fill={color} />
    </Svg>
  );
}

/** A panda's head, or the part of it in `box`, filling what it lies in. */
export function Head({ slug, photo, width, height, box = [0, 0, FACE_UNITS], }: {
  slug: string;
  photo: FacePhoto;
  width: number;
  height: number;
  box?: readonly [left: number, top: number, side: number];
}) {
  const [x, y, half] = photo.box;
  const scale = Math.max(width, height) / box[2];
  const units = FACE_UNITS / (2 * half);
  const left = width / 2 - (box[0] + box[2] / 2) * scale;
  const top = height / 2 - (box[1] + box[2] / 2) * scale;
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <Image
        source={photoSource(slug, photo)}
        recyclingKey={`${slug}${photo.file}`}
        style={{ position: "absolute", left: left - (x - half) * units * scale, top: top - (y - half) * units * scale, width: photo.size[0] * units * scale, height: photo.size[1] * units * scale }}
        contentFit="fill"
        transition={180}
        accessible={false}
      />
    </View>
  );
}
