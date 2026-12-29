import { Image } from "expo-image";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { MAP } from "@/design/colors";

import { type Camera, type Stage, middleOf, pictureBox } from "./camera";
import { nightPicture } from "./shade";

/** Dots for each radian the pictures are laid out with, before they are scaled to where the camera is. */
const LAID = 190;
/** The finer picture of China comes up between these. */
const FINER = [230, 390] as const;

const PICTURES = {
  world: { day: require("../../../assets/relief/world-day.webp"), lamps: require("../../../assets/relief/world-lamps.webp") },
  china: { day: require("../../../assets/relief/china-day.webp"), lamps: require("../../../assets/relief/china-lamps.webp") },
} as const;

const WORLD = pictureBox("world");
const boxOf = (name: keyof typeof PICTURES) => {
  const { x, y, width, height } = pictureBox(name);
  return { position: "absolute", left: (x - WORLD.x) * LAID, top: (y - WORLD.y) * LAID, width: width * LAID, height: height * LAID } as const;
};
const BOX = { world: boxOf("world"), china: boxOf("china") };

/** The earth from above: the day, the night laid over it, and the lamps that are on in the dark. */
export function Ground({ view, stage, now }: { view: Readonly<SharedValue<Camera>>; stage: Stage; now: Date }) {
  const [middleX, middleY] = [stage.width / 2, middleOf(stage)];
  const placed = useAnimatedStyle(() => {
    const { x, y, k } = view.get();
    return { transform: [{ translateX: middleX + (WORLD.x - x) * k }, { translateY: middleY + (WORLD.y - y) * k }, { scale: k / LAID }] };
  });
  const finer = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (view.get().k - FINER[0]) / (FINER[1] - FINER[0]))) }));
  const picture = (name: keyof typeof PICTURES, kind: "day" | "lamps") => (
    <Image source={PICTURES[name][kind]} style={StyleSheet.absoluteFill} contentFit="fill" allowDownscaling={false} transition={0} accessible={false} />
  );
  return (
    <Animated.View aria-hidden pointerEvents="none" style={[styles.earth, BOX.world, placed]}>
      {picture("world", "day")}
      <Animated.View style={[BOX.china, finer]}>{picture("china", "day")}</Animated.View>
      <Image source={nightPicture(now, MAP.sea)} style={StyleSheet.absoluteFill} contentFit="fill" allowDownscaling={false} transition={0} cachePolicy="none" accessible={false} />
      {picture("world", "lamps")}
      <Animated.View style={[BOX.china, finer]}>{picture("china", "lamps")}</Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ earth: { left: 0, top: 0, transformOrigin: "0 0" } });
