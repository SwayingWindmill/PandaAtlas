import { DAY_MINUTES, clock, isOn, minuteIn } from "@zhipanda/my-panda/live";
import { Fragment, useRef, useState } from "react";
import { type GestureResponderEvent, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Band } from "@/components/words";
import { BLACK, DUSK, ON_PHOTO, PINK } from "@/design/colors";
import { selectionHaptic } from "@/lib/haptics";

import { BEIJING, type Showing, hoursWords } from "./showings";

const STEP = 15;
const HOURS = [0, 6, 12, 18, 24];
/** A finger that moves less than this has not chosen a direction yet. */
const SLACK = 6;
const KNOB = 28;
const across = (minute: number): `${number}%` => `${(minute / DAY_MINUTES) * 100}%`;

/** One day from left to right, and which cameras are live at the hour of the white line. */
export function LiveDay({ showings, now }: { showings: readonly Showing[]; now: Date }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [width, setWidth] = useState(1);
  const start = useRef({ x: 0, y: 0 });
  const present = minuteIn(now, BEIJING);
  const minute = picked ?? present;
  const live = showings.filter(({ spans }) => isOn(spans, minute)).length;
  const put = (next: number) => {
    const whole = Math.min(DAY_MINUTES - STEP, Math.max(0, Math.round(next / STEP) * STEP));
    if (whole === minute) return;
    if (Math.floor(whole / 60) !== Math.floor(minute / 60)) selectionHaptic();
    setPicked(whole);
  };
  const follow = ({ nativeEvent: { locationX } }: GestureResponderEvent) => put((locationX / width) * DAY_MINUTES);
  return (
    <Band dark style={{ backgroundColor: BLACK }}>
      <Text variant="title" className="tabular-nums" accessibilityLiveRegion="polite">{`${picked === null ? "现在 " : ""}${clock(minute)}，${live} 路在直播`}</Text>
      <Text className="pt-2">左右拖白线，看那时候哪里在直播。都是北京时间。</Text>
      <View className="pt-10">
        <View
          onLayout={({ nativeEvent: { layout } }) => setWidth(layout.width)}
          // Up and down is for the page, from side to side for the line.
          onStartShouldSetResponderCapture={({ nativeEvent: { pageX, pageY } }) => {
            start.current = { x: pageX, y: pageY };
            return false;
          }}
          onMoveShouldSetResponder={({ nativeEvent: { pageX, pageY } }) => Math.abs(pageX - start.current.x) > Math.max(SLACK, Math.abs(pageY - start.current.y))}
          // Otherwise the page takes the finger back once it strays up or down.
          onResponderGrant={() => true}
          onResponderTerminationRequest={() => false}
          onResponderMove={follow}
        >
          <View
            accessible
            role="slider"
            tabIndex={0}
            accessibilityLabel="看哪个时候的直播"
            aria-valuemin={0}
            aria-valuemax={DAY_MINUTES}
            aria-valuenow={minute}
            aria-valuetext={`${clock(minute)}，${live} 路在直播`}
            accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) => put(minute + (actionName === "increment" ? 60 : -60))}
            onStartShouldSetResponder={() => true}
            onResponderRelease={follow}
          >
            {/* What is touched stays the whole chart, so that the place of the finger is counted from its left. */}
            <View className="pointer-events-none">
              {showings.map((showing) => (
                <Fragment key={showing.feed.key}>
                  <View className="overflow-hidden rounded-pill" style={{ height: 40, backgroundColor: DUSK }}>
                    {showing.spans.map(([from, to]) => <View key={from} className="absolute inset-y-0" style={{ left: across(from), width: across(to - from), backgroundColor: PINK.flat }} />)}
                  </View>
                  {/* The white line goes behind the words. */}
                  <View className="flex-row justify-between gap-3 pt-1 pb-3" style={{ zIndex: 2 }}>
                    <Text variant="footnote" numberOfLines={1} className="shrink pr-2 font-strong" style={{ backgroundColor: BLACK }}>{showing.feed.name.zh}</Text>
                    <Text variant="footnote" className="pl-2 tabular-nums" style={{ backgroundColor: BLACK }}>{hoursWords(showing)}</Text>
                  </View>
                </Fragment>
              ))}
              <View aria-hidden className="absolute" style={{ left: across(minute), top: -10, bottom: 38, width: 4, marginLeft: -2, borderRadius: 2, backgroundColor: ON_PHOTO.ink, zIndex: 1 }}>
                <View className="absolute rounded-pill" style={{ left: 2 - KNOB / 2, top: -14, width: KNOB, height: KNOB, backgroundColor: ON_PHOTO.ink, borderWidth: 3, borderColor: BLACK }} />
              </View>
            </View>
          </View>
        </View>
        <View aria-hidden className="flex-row justify-between">
          {HOURS.map((hour) => <Text key={hour} variant="footnote" className="font-display tabular-nums">{`${hour}:00`}</Text>)}
        </View>
      </View>
    </Band>
  );
}
