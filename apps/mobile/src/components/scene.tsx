import { type ReactNode, useEffect, useId } from "react";
import { Image, StyleSheet, View, type ViewProps, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { type Colors, PALETTE } from "@/design/colors";
import { useColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const LEAVES_NEAR = require("../../assets/scene/leaves-near.webp") as number;
const LEAVES_FAR = require("../../assets/scene/leaves-far.webp") as number;
const GRAIN = require("../../assets/scene/grain.png") as number;
/** Height by width of the shadows of the leaves. */
const LEAVES_TALL = 1100 / 900;
/** How light dies away from the middle of a wall: evenly, so that nothing shows where it ends. */
const FALL_OFF = [1, 0.93, 0.76, 0.54, 0.31, 0.12, 0];
/** Over how many points the wall bends into the floor. */
const BEND = 56;

/** On the web all gradients of a page share their names. */
const useGradientId = () => useId().replace(/\W/g, "_");

/** The shadow of bamboo in a light wind. */
function Leaves({ source, width, color, opacity, seconds, reach }: { source: number; width: number; color: string; opacity: number; seconds: number; reach: number }) {
  const still = useReducedMotion();
  const wind = useSharedValue(0);
  useEffect(() => {
    if (!still) wind.set(withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, wind, seconds]);
  const sway = useAnimatedStyle(() => ({ transform: [{ translateX: (wind.get() - 0.5) * reach }, { rotate: `${(wind.get() - 0.5) * 1.6}deg` }] }));
  return <Animated.Image source={source} tintColor={color} style={[{ position: "absolute", top: -24, right: -width * 0.04, width: width * 1.08, height: width * 1.08 * LEAVES_TALL, opacity, transformOrigin: "100% 0%" }, sway]} />;
}

/** A wall with light falling on its middle. */
function Wall({ light, edge }: { light: string; edge: string }) {
  const id = useGradientId();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx={42} cy={36} r={66} gradientUnits="userSpaceOnUse">
          {FALL_OFF.map((opacity, index) => <Stop key={index} offset={index / (FALL_OFF.length - 1)} stopColor={light} stopOpacity={opacity} />)}
        </RadialGradient>
      </Defs>
      <Rect width={100} height={100} fill={edge} />
      <Rect width={100} height={100} fill={`url(#${id})`} />
    </Svg>
  );
}

function Floor({ height, bend, color }: { height: number; bend: number; color: string }) {
  const id = useGradientId();
  return (
    <Svg width="100%" height={height + bend} viewBox="0 0 1 1" preserveAspectRatio="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
      <Defs>
        <LinearGradient id={id} x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor={color} stopOpacity={0} />
          <Stop offset={bend / (height + bend)} stopColor={color} stopOpacity={0.92} />
          <Stop offset={1} stopColor={color} />
        </LinearGradient>
      </Defs>
      <Rect width={1} height={1} fill={`url(#${id})`} />
    </Svg>
  );
}

const lightOf = (colors: Colors, faces: boolean) => (faces ? { light: colors.stageLight, edge: colors.stage } : { light: colors.sceneLight, edge: colors.sceneEdge });

/**
 * The wall and the floor a panda sits before, in the light of its own hour: sun by day, moon by night, and the shadow
 * of bamboo moving over it. Fills what it is put in. `floor` is how high the floor comes; without it there is only
 * the wall. `faces` is the wall faces are guessed on.
 */
export function Scene({ floor = 0, faces = false, colors: given }: { floor?: number; faces?: boolean; colors?: Colors }) {
  const current = useColors();
  const colors = given ?? current;
  const across = Math.min(useWindowDimensions().width, 620);
  const dark = colors === PALETTE.dark ? 0.6 : 0.4;
  return (
    <View aria-hidden style={styles.scene}>
      <Wall {...lightOf(colors, faces)} />
      <View style={{ position: "absolute", top: 0, right: 0, width: across, height: "100%" }}>
        <Leaves source={LEAVES_FAR} width={across} color={colors.shade} opacity={dark} seconds={9} reach={16} />
        <Leaves source={LEAVES_NEAR} width={across} color={colors.shade} opacity={dark} seconds={6} reach={9} />
      </View>
      {floor > 0 ? <Floor height={floor} bend={BEND} color={colors.sceneFloor} /> : null}
      <Image source={GRAIN} resizeMode="repeat" style={styles.grain} />
    </View>
  );
}

/** A small lit place in a page, where one or more pandas sit or faces hang. Its light does not move. */
export function Nook({ faces = false, floor = 0, className, style, children }: { faces?: boolean; floor?: number; className?: string; style?: ViewProps["style"]; children?: ReactNode }) {
  const colors = useColors();
  return (
    <View className={cn("overflow-hidden", className)} style={[styles.nook, style]}>
      {/* On a phone "100%" leaves out the padding, so the light gets a box without any. */}
      <View aria-hidden style={StyleSheet.absoluteFill}>
        <Wall {...lightOf(colors, faces)} />
        {floor > 0 ? <Floor height={floor} bend={floor * 0.7} color={colors.sceneFloor} /> : null}
      </View>
      {children}
    </View>
  );
}

/** The page itself, lying over the foot of a scene. */
export function Sheet({ children }: { children: ReactNode }) {
  return <View className="grow bg-page" style={styles.sheet}>{children}</View>;
}
/** How far the sheet covers the scene above it. */
export const SHEET_OVER = 28;

const styles = StyleSheet.create({
  scene: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, overflow: "hidden", pointerEvents: "none" },
  grain: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  nook: { borderRadius: 22, borderCurve: "continuous" },
  sheet: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: "continuous" },
});
