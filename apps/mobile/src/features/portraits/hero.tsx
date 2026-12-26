import { type ReactNode, useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeIn, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { Text } from "@/components/ui/text";
import { useColors } from "@/lib/theme";

import { EyeFace, apartOn, eyesBelowTop } from "./eye-face";
import { PandaPicture } from "./panda-picture";
import { PICTURES } from "./pictures";

export const PAGE_WIDTH = 480;
/** How long it is until the panda sits there whole. */
const REVEAL_MS = 2000;
const HOLD_MS = 500;
const NAME = 150;
const GROUND = 78;
/** How far its feet come over the edge of the ground. */
const FEET = 18;

/** Latin letters are narrower than Chinese ones. */
const breadth = (name: string) => [...name].reduce((sum, letter) => sum + (letter.charCodeAt(0) < 256 ? 0.62 : 1), 0);

/** A sign of this face is wider than it is tall. The biggest a name can be written on one line of `width`. */
export const nameSize = (name: string, width: number, most = NAME) => Math.min(most, Math.floor((width - 24) / (breadth(name) * 1.16)));

/**
 * The panda of a page under its own name. With `fromEyes` it comes out of its mark: the eye patches stand alone on a
 * white face, the panda grows around them, and the view draws back until it sits there whole. It is
 * bigger than its place while it does, so what stands under it comes in `AfterReveal`.
 */
export function Hero({ slug, name, fromEyes = false }: { slug: string; name: string; fromEyes?: boolean }) {
  const { ground, name: nameColor } = useColors();
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
  const still = useReducedMotion();
  const size = nameSize(name, width);
  const tall = Math.min(330, width * 0.82);
  const nameHeight = Math.round(size * 1.12);
  const height = Math.round(nameHeight * 0.9 + tall);
  const picture = PICTURES[slug];
  const plays = fromEyes && !still;
  const seen = useSharedValue(plays ? 0 : 1);

  useEffect(() => {
    if (plays) seen.set(withDelay(HOLD_MS, withTiming(1, { duration: REVEAL_MS - HOLD_MS, easing: Easing.linear })));
  }, [plays, seen]);

  const rise = useAnimatedStyle(() => {
    const p = interpolate(seen.get(), [0.35, 1], [0, 1], "clamp");
    return { opacity: p, transform: [{ translateY: (1 - Easing.out(Easing.cubic)(p)) * 24 }] };
  });

  const floor = useAnimatedStyle(() => ({ opacity: interpolate(seen.get(), [0.2, 0.5], [0, 1], "clamp") }));

  return (
    <View style={{ height: picture ? height : nameHeight + 24 }}>
      <Animated.View style={[styles.name, rise]}>
        <Text role="heading" aria-level={1} accessibilityRole="header" numberOfLines={1} className="text-center font-display" style={{ color: nameColor, fontSize: size, lineHeight: nameHeight }}>
          {name}
        </Text>
      </Animated.View>
      {picture ? (
        <>
          <Animated.View style={[styles.ground, { backgroundColor: ground }, floor]} />
          <Drawn slug={slug} height={tall} stage={{ width, height }} seen={seen} plays={plays} />
        </>
      ) : null}
    </View>
  );
}

/** What a page says under a panda that is still coming out of its eyes. */
export function AfterReveal({ plays, children }: { plays: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  return <Animated.View entering={plays && !still ? FadeIn.delay(REVEAL_MS * 0.85).duration(300) : undefined}>{children}</Animated.View>;
}

function Drawn({ slug, height, stage, seen, plays }: {
  slug: string;
  height: number;
  stage: { width: number; height: number };
  seen: { get: () => number };
  plays: boolean;
}) {
  const { eyes, shape, tall } = PICTURES[slug]!;
  const h = height * tall;
  const w = h * shape;
  const left = (stage.width - w) / 2;
  const top = stage.height - FEET - h;
  const face = Math.min(stage.width * 0.8, 340);
  // Close enough for the panda's own patches to lie under the drawn ones.
  const close = apartOn(face) / (eyes.apart * h);
  const fromX = stage.width / 2 - (left + eyes.x * w);
  const fromY = stage.height * 0.42 - (top + eyes.y * h);

  const view = useAnimatedStyle(() => {
    const back = Easing.inOut(Easing.cubic)(interpolate(seen.get(), [0.3, 1], [0, 1], "clamp"));
    return {
      opacity: interpolate(seen.get(), [0, 0.3], [0, 1], "clamp"),
      transform: [
        { translateX: fromX * (1 - back) },
        { translateY: fromY * (1 - back) },
        { rotate: `${-eyes.turn * (1 - back)}deg` },
        // By even steps to the eye: a zoom is a ratio, not a distance.
        { scale: close ** (1 - back) },
      ],
    };
  });
  const mark = useAnimatedStyle(() => ({ opacity: interpolate(seen.get(), [0.12, 0.34], [1, 0], "clamp") }));

  return (
    <>
      <Animated.View style={[{ position: "absolute", left, top, width: w, height: h, transformOrigin: [eyes.x * w, eyes.y * h, 0] }, view]}>
        <PandaPicture slug={slug} height={height} large />
      </Animated.View>
      {plays ? (
        <Animated.View style={[styles.mark, { left: (stage.width - face) / 2, top: stage.height * 0.42 - eyesBelowTop(face) }, mark]}>
          <EyeFace slug={slug} width={face} />
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  name: { position: "absolute", left: 0, right: 0, top: 0 },
  ground: { position: "absolute", left: -1000, right: -1000, bottom: 0, height: GROUND },
  mark: { position: "absolute", pointerEvents: "none" },
});
