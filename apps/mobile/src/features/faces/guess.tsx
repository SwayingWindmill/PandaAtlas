import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { Text } from "@/components/ui/text";
import { LIFT, ROOM } from "@/design/colors";
import { Round } from "@/features/portraits/panda-photo";
import type { Panda } from "@/features/roster/roster";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

import { rememberFace } from "./known";
import { countFace } from "./today";

function Name({ panda, wrong, across, onPress }: { panda: Panda; wrong: boolean; across: 2 | 3; onPress: () => void }) {
  const still = useReducedMotion();
  const shake = useSharedValue(0);
  const shaken = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  function press() {
    onPress();
    if (!still) shake.set(withSequence(withTiming(-7, { duration: 50 }), withTiming(6, { duration: 80 }), withTiming(-3, { duration: 70 }), withTiming(0, { duration: 60 })));
  }
  return (
    <Animated.View style={[{ width: `${100 / across}%` }, shaken]} className="p-1.5">
      <Pressable
        role="button"
        accessibilityLabel={wrong ? `不是${panda.name}` : panda.name}
        disabled={wrong}
        onPress={press}
        className={cn("flex-row items-center justify-center rounded-pill active:opacity-80", across === 3 ? "gap-1 px-1" : "gap-2 px-2")}
        style={wrong ? { height: 60, backgroundColor: ROOM.quiet } : { height: 60, backgroundColor: ROOM.white, backgroundImage: ROOM.button, boxShadow: LIFT.button }}
      >
        {/* After a wrong guess it shows its own face, to be held against the one above. */}
        {wrong ? <Animated.View entering={ZoomIn.duration(220)}><Round panda={panda} size={across === 3 ? 34 : 46} /></Animated.View> : null}
        <Text variant={wrong && across === 3 ? "footnote" : "headline"} role="none" numberOfLines={1} className="shrink font-display" style={{ color: wrong ? ROOM.soft : ROOM.ink }}>{panda.name}</Text>
      </Pressable>
    </Animated.View>
  );
}

/** The names one of which belongs to the face shown. Calls `onRight` once it was found. */
export function Names({ answer, options, day, onWrong, onRight }: { answer: Panda; options: readonly Panda[]; day: string; onWrong?: (panda: Panda) => void; onRight: () => void }) {
  const [wrong, setWrong] = useState<ReadonlySet<string>>(new Set());
  function guess(panda: Panda) {
    if (panda.id === answer.id) {
      successHaptic();
      void rememberFace(answer.id);
      void countFace(day);
      return onRight();
    }
    selectionHaptic();
    setWrong(new Set([...wrong, panda.id]));
    onWrong?.(panda);
  }
  return (
    <View className="flex-row flex-wrap">
      {options.map((panda) => <Name key={panda.id} panda={panda} across={options.length === 3 ? 3 : 2} wrong={wrong.has(panda.id)} onPress={() => guess(panda)} />)}
    </View>
  );
}
