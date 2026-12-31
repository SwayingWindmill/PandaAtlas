import { type ReactNode, useEffect } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { BLACK, PINK, ROOM } from "@/design/colors";

const MARK = "M14.5 2.5C7.5 1.5 2 9 1.500 17.500c-.4 7 5.500 10.500 10 6.500 3-2.600 2.500-5.500 5-9.500C20 9 20.500 3.300 14.500 2.500z";

/** One small eye patch for every question of the round, pink up to this one. */
export function Marks({ step, steps }: { step: number; steps: number }) {
  return (
    <View className="flex-row gap-1" accessible accessibilityLabel={`第 ${step + 1} 题，一共 ${steps} 题`}>
      {Array.from({ length: steps }, (_, index) => <Svg key={index} width={15} height={19} viewBox="0 0 22 28" aria-hidden><Path d={MARK} fill={index <= step ? PINK.flat : ROOM.dim} /></Svg>)}
    </View>
  );
}

/** Words on a black shape like the patch around a panda's eye. It shakes when `shaken` counts on. */
export function Patch({ flat = false, shaken, style, children }: { flat?: boolean; shaken: number; style?: ViewStyle; children: ReactNode }) {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (shaken > 0 && !still) x.set(withSequence(withTiming(-9, { duration: 60 }), withTiming(8, { duration: 90 }), withTiming(-4, { duration: 80 }), withTiming(0, { duration: 70 })));
  }, [shaken, still, x]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View exiting={FadeOut.duration(180)} style={[{ alignItems: "center" }, style, moved]} accessibilityLiveRegion="polite">
      {/* A phone turns an Svg around its corner, a view around its middle. */}
      <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: flat ? "-2deg" : "-9deg" }] }]}>
        <Svg aria-hidden preserveAspectRatio="none" viewBox="0 0 100 100" width="100%" height="100%">
          <Path d="M55 1C81 0 100 19 99 45C98 72 80 98 50 99C21 100 2 81 1 56C0 28 25 2 55 1Z" fill={BLACK} />
        </Svg>
      </View>
      {children}
    </Animated.View>
  );
}
