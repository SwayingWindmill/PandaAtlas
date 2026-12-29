import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, type SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";

import { Text } from "@/components/ui/text";
import { BLACK, MAP, ON_PHOTO, PINK } from "@/design/colors";
import { Round } from "@/features/portraits/panda-photo";
import type { Shown } from "@/features/portraits/shot";

import { type Camera, type Spot, type Stage, middleOf } from "./camera";
import { CHOSEN, FACE, SECOND } from "./marks";

const EASE = Easing.inOut(Easing.cubic);
const EDGE = 2.5;
const RING = 4;
/** A mark this far off its spot is tied to it by a line. */
const TIED = 0.8 * (FACE / 2);
const LABEL = 120;

export interface MarkLook extends Spot {
  /** One or two of those who stand here. */
  pandas: readonly Shown[];
  label: string | null;
  said: string;
  /** How many pandas it stands for. */
  count: number;
  chosen: boolean;
  /** It is night there. */
  dark: boolean;
  offset: Spot;
}

/** Faces at a spot of the map. They keep to the part of the screen where the map can be seen. */
export function MapMark({ mark, view, stage, length, reachable, onPress }: {
  mark: MarkLook;
  view: Readonly<SharedValue<Camera>>;
  stage: Stage;
  length: number;
  reachable: boolean;
  onPress: () => void;
}) {
  const { x, y, offset, chosen, pandas, label, said, count, dark } = mark;
  const asideX = useSharedValue(offset.x);
  const asideY = useSharedValue(offset.y);
  const size = useSharedValue(chosen ? CHOSEN : 1);
  useEffect(() => {
    asideX.set(withTiming(offset.x, { duration: length, easing: EASE }));
    asideY.set(withTiming(offset.y, { duration: length, easing: EASE }));
  }, [asideX, asideY, offset.x, offset.y, length]);
  useEffect(() => size.set(withTiming(chosen ? CHOSEN : 1, { duration: 320 })), [size, chosen]);

  const edge = chosen ? RING : EDGE;
  const wide = FACE + (pandas.length - 1) * SECOND;
  // As large as the faces are drawn. Android finds nothing outside the size a view was laid out with.
  const large = chosen ? CHOSEN : 1;
  const [width, height] = [wide * large + 8, FACE * large + 8];

  const [middleX, middleY, { top, bottom }] = [stage.width / 2, middleOf(stage), stage];
  const seen = useDerivedValue(() => {
    const down = middleY + (y - view.get().y) * view.get().k + asideY.get();
    return chosen ? 1 : Math.min(1, Math.max(0, 1 - Math.max(top - down, down - bottom) / 6));
  });
  const spot = useAnimatedStyle(() => {
    const camera = view.get();
    return { opacity: seen.get(), transform: [{ translateX: middleX + (x - camera.x) * camera.k }, { translateY: middleY + (y - camera.y) * camera.k }] };
  });
  const stand = useAnimatedStyle(() => {
    const camera = view.get();
    return {
      opacity: seen.get(),
      transform: [
        { translateX: middleX + (x - camera.x) * camera.k + asideX.get() - width / 2 },
        { translateY: middleY + (y - camera.y) * camera.k + asideY.get() - height / 2 },
      ],
    };
  });
  const line = useAnimatedStyle(() => {
    const [across, down] = [asideX.get(), asideY.get()];
    const far = Math.hypot(across, down);
    return { opacity: far > TIED ? 1 : 0, transform: [{ rotate: `${Math.atan2(down, across)}rad` }, { scaleX: Math.max(0.01, far) }] };
  });
  const point = useAnimatedStyle(() => ({ opacity: Math.hypot(asideX.get(), asideY.get()) > TIED ? 1 : 0 }));
  const faces = useAnimatedStyle(() => ({ transform: [{ scale: size.get() }] }));

  return (
    // It comes up and goes as one thing, and is hidden near the words as another.
    <Animated.View pointerEvents="box-none" entering={FadeIn.duration(260)} exiting={FadeOut.duration(140)} style={[StyleSheet.absoluteFill, { zIndex: chosen ? 3 : 1 }]}>
      <Animated.View aria-hidden pointerEvents="none" style={[styles.spot, spot]}>
        <Animated.View style={[styles.line, styles.under, line]} />
        <Animated.View style={[styles.line, line]} />
        <Animated.View style={[styles.point, point]} />
      </Animated.View>
      <Animated.View pointerEvents={reachable ? "box-none" : "none"} style={[styles.stand, { width, height }, stand]}>
        <Pressable role="button" accessibilityLabel={said} aria-pressed={chosen} aria-hidden={!reachable} tabIndex={reachable ? 0 : -1} onPress={onPress} style={styles.press}>
          <Animated.View style={[styles.faces, faces]}>
            {pandas.map((panda, index) => (
              <View key={panda.id} style={{ marginLeft: index ? SECOND - FACE - 2 * edge : -edge, marginVertical: -edge, padding: edge, borderRadius: FACE, backgroundColor: chosen ? PINK.flat : ON_PHOTO.ink, boxShadow: MAP.lift, zIndex: pandas.length - index }}>
                <Round panda={panda} size={FACE} />
                {dark && !chosen ? <View style={[StyleSheet.absoluteFill, { margin: edge, borderRadius: FACE, backgroundColor: BLACK, opacity: 0.4 }]} /> : null}
              </View>
            ))}
          </Animated.View>
          {count > 1 ? <View style={[styles.count, { right: (large - 1) * wide / 2 - 5, top: (large - 1) * FACE / 2 - 4 }]}><Text variant="label" className="font-strong tabular-nums" style={styles.number}>{count}</Text></View> : null}
        </Pressable>
        {label ? <Text aria-hidden variant="label" numberOfLines={1} className="text-center font-strong" style={[styles.label, { left: (width - LABEL) / 2, top: height + (chosen ? 3 : 1) }]}>{label}</Text> : null}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  spot: { position: "absolute", left: 0, top: 0, width: 0, height: 0 },
  stand: { position: "absolute", left: 0, top: 0 },
  press: { flex: 1, alignItems: "center", justifyContent: "center" },
  faces: { flexDirection: "row" },
  line: { position: "absolute", left: 0, top: -0.9, width: 1, height: 1.8, backgroundColor: ON_PHOTO.ink, transformOrigin: "0 50%" },
  under: { top: -2, height: 4, backgroundColor: MAP.behind },
  point: { position: "absolute", left: -3.5, top: -3.5, width: 7, height: 7, borderRadius: 4, backgroundColor: ON_PHOTO.ink },
  count: { position: "absolute", minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: BLACK, alignItems: "center", justifyContent: "center", zIndex: 4 },
  number: { color: ON_PHOTO.ink },
  label: { position: "absolute", width: LABEL, maxWidth: LABEL, color: ON_PHOTO.ink, textShadowColor: BLACK, textShadowRadius: 5, pointerEvents: "none" },
});
