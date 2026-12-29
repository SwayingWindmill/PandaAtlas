import Animated, { FadeIn, type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { MAP, ON_PHOTO, PINK } from "@/design/colors";

import { type Camera, type Spot, type Stage, middleOf, onScreen } from "./camera";
import type { Move } from "./moves";

/** The ways they travelled. They are drawn for where the camera goes, and scaled until it is there. */
export function Ways({ moves, chosen, goal, view, stage }: { moves: readonly Move[]; chosen: number; goal: Camera; view: Readonly<SharedValue<Camera>>; stage: Stage }) {
  const [middleX, middleY] = [stage.width / 2, middleOf(stage)];
  const placed = useAnimatedStyle(() => {
    const { x, y, k } = view.get();
    const scale = k / goal.k;
    return { transform: [{ translateX: middleX * (1 - scale) + (goal.x - x) * k }, { translateY: middleY * (1 - scale) + (goal.y - y) * k }, { scale }] };
  });
  return (
    <Animated.View aria-hidden pointerEvents="none" entering={FadeIn.duration(300)} style={[{ position: "absolute", left: 0, top: 0, width: stage.width, height: stage.height, transformOrigin: "0 0" }, placed]}>
      <Svg width={stage.width} height={stage.height} style={{ overflow: "visible" }}>
        {moves.map(({ key, from, to }, index) => {
          if (!from) return null;
          const [start, end] = [onScreen(from, goal, stage), onScreen(to, goal, stage)];
          const high = Math.min(start.y, end.y) - Math.min(120, Math.abs(start.x - end.x) * 0.35 + 18);
          const on = index === chosen;
          return [
            <Path key={key} d={`M${start.x} ${start.y}Q${(start.x + end.x) / 2} ${high} ${end.x} ${end.y}`} fill="none" stroke={PINK.flat} strokeWidth={on ? 5 : 2} strokeOpacity={on ? 1 : 0.4} strokeLinecap="round" />,
            <Circle key={`${key} from`} cx={start.x} cy={start.y} r={on ? 6 : 3} fill={PINK.flat} />,
          ];
        })}
      </Svg>
    </Animated.View>
  );
}

const DOT = 30;

/** Where the fan is. */
export function You({ at, view, stage }: { at: Spot; view: Readonly<SharedValue<Camera>>; stage: Stage }) {
  const [middleX, middleY] = [stage.width / 2 - DOT / 2, middleOf(stage) - DOT / 2];
  const placed = useAnimatedStyle(() => {
    const { x, y, k } = view.get();
    return { transform: [{ translateX: middleX + (at.x - x) * k }, { translateY: middleY + (at.y - y) * k }] };
  });
  return (
    <Animated.View accessible accessibilityLabel="你在这里" pointerEvents="none" entering={FadeIn.duration(300)} style={[{ position: "absolute", left: 0, top: 0, width: DOT, height: DOT }, placed]}>
      <Svg width={DOT} height={DOT}>
        <Circle cx={DOT / 2} cy={DOT / 2} r={DOT / 2} fill={MAP.halo} />
        <Circle cx={DOT / 2} cy={DOT / 2} r={7.5} fill={PINK.flat} stroke={ON_PHOTO.ink} strokeWidth={3} />
      </Svg>
    </Animated.View>
  );
}
