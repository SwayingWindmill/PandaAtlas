import { useState } from "react";
import { type GestureResponderEvent, View } from "react-native";

import { LIFT, MAP, PINK } from "@/design/colors";
import { selectionHaptic } from "@/lib/haptics";

const HOURS = 24;
/** A quarter of an hour. */
const STEP = 0.25;
const KNOB = 30;

/** Looks up to a day ahead. */
export function TimeSlider({ value, said, onChange }: { value: number; said: string; onChange: (hours: number) => void }) {
  const [width, setWidth] = useState(0);
  const room = Math.max(1, width - KNOB);
  const set = (hours: number) => {
    const next = Math.min(HOURS, Math.max(0, Math.round(hours / STEP) * STEP));
    if (next === value) return;
    if (Math.floor(next) !== Math.floor(value)) selectionHaptic();
    onChange(next);
  };
  const follow = ({ nativeEvent: { locationX } }: GestureResponderEvent) => set(((locationX - KNOB / 2) / room) * HOURS);
  return (
    <View
      accessible
      role="slider"
      tabIndex={0}
      accessibilityLabel="往后看几个小时"
      aria-valuemin={0}
      aria-valuemax={HOURS}
      aria-valuenow={value}
      aria-valuetext={said}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => set(value + (actionName === "increment" ? 1 : -1))}
      onLayout={({ nativeEvent: { layout } }) => setWidth(layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={follow}
      onResponderMove={follow}
      className="h-11 flex-1 justify-center"
    >
      {/* What is touched stays the slider itself, so that the place of the finger is counted from its left. */}
      <View className="pointer-events-none rounded-pill" style={{ height: 5, backgroundColor: MAP.track }} />
      <View className="pointer-events-none absolute rounded-pill" style={{ left: (value / HOURS) * room, width: KNOB, height: KNOB, backgroundColor: PINK.flat, backgroundImage: PINK.lit, boxShadow: LIFT.button }} />
    </View>
  );
}
