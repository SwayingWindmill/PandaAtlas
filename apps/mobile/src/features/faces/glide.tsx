import type { FacePhoto, Rect } from "@zhipanda/my-panda/questions";
import { Image } from "expo-image";
import { type ReactNode, useEffect } from "react";
import { StyleSheet, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { photoSource } from "./head";

export const GLIDE = 720;

/** Lies at `rect`, and goes over to a new one whenever that changes. */
export function Glide({ rect: { left, top, width, height }, style, children, hidden }: { rect: Rect; style?: ViewStyle; children: ReactNode; hidden?: boolean }) {
  const still = useReducedMotion();
  const [x, y, w, h] = [useSharedValue(left), useSharedValue(top), useSharedValue(width), useSharedValue(height)];
  useEffect(() => {
    const go = (to: number) => (still ? to : withTiming(to, { duration: GLIDE, easing: Easing.bezier(0.3, 0.05, 0.12, 1) }));
    x.set(go(left));
    y.set(go(top));
    w.set(go(width));
    h.set(go(height));
  }, [x, y, w, h, left, top, width, height, still]);
  const lies = useAnimatedStyle(() => ({ left: x.get(), top: y.get(), width: w.get(), height: h.get() }));
  return <Animated.View aria-hidden={hidden} style={[{ position: "absolute", overflow: "hidden" }, style, lies]}>{children}</Animated.View>;
}

/** The whole photo, lying at `rect`. */
export function Laid({ slug, photo, rect, onGone }: { slug: string; photo: FacePhoto; rect: Rect; onGone?: () => void }) {
  return (
    <Glide rect={rect} hidden>
      <Image source={photoSource(slug, photo)} recyclingKey={`${slug}${photo.file}`} style={StyleSheet.absoluteFill} contentFit="fill" onError={onGone} accessible={false} />
    </Glide>
  );
}
