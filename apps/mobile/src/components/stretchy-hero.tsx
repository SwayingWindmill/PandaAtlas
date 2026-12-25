import type { PhotoFocus } from "@zhipanda/my-panda";
import { Link } from "expo-router";
import type { ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import Animated, {
  Extrapolation,
  type SharedValue,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable } from "uniwind";
import { RemoteImage } from "@/components/remote-image";

/**
 * A full-bleed photograph under the status bar that stretches from its bottom edge on pull-down and
 * drifts a little slower than the page on scroll, as Music and App Store heroes do. On iOS 18+ it
 * is the target a tapped tile zooms into. `overlay` is drawn on the photo (an institution's name).
 */
export function StretchyHero({
  url,
  height: base,
  scrollY,
  onPress,
  label,
  focus,
  ground,
  overlay,
}: {
  url: string;
  height: number;
  scrollY: SharedValue<number>;
  onPress?: () => void;
  label: string;
  /** Where to look when the photo is cropped. */
  focus?: PhotoFocus | null;
  /** Fills the frame until the photo arrives. */
  ground?: string;
  overlay?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const muted = String(useCSSVariable("--color-muted"));
  const height = base + insets.top;
  // With Reduce Motion the photo scrolls with the page instead of drifting behind it; the pull-down stretch,
  // which follows the finger, stays.
  const reduced = useReducedMotion();
  const drift = reduced ? 0 : 0.35;
  const stretch = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      transform: [
        { translateY: interpolate(y, [-height, 0, height], [-height / 2, 0, height * drift], Extrapolation.CLAMP) },
        { scale: interpolate(y, [-height, 0], [2, 1], Extrapolation.CLAMP) },
      ],
    };
  });
  const photo = <RemoteImage source={url} style={{ flex: 1 }} contentFit="cover" contentPosition={focus ? { left: `${focus.x}%`, top: `${focus.y}%` } : "center"} accessible={false} transition={200} />;
  return (
    <View style={{ height, overflow: Platform.OS === "web" ? "hidden" : "visible" }}>
      <Animated.View style={[{ height, backgroundColor: ground ?? muted }, stretch]}>
        <Link.AppleZoomTarget>
          {onPress ? (
            <Pressable onPress={onPress} role="button" accessibilityLabel={label} style={{ flex: 1 }}>
              {photo}
            </Pressable>
          ) : (
            <View style={{ flex: 1 }} accessibilityLabel={label}>
              {photo}
            </View>
          )}
        </Link.AppleZoomTarget>
      </Animated.View>
      {overlay}
    </View>
  );
}
