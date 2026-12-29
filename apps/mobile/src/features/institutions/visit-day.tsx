import { localDay, localTime } from "@zhipanda/my-panda";
import { type VisitHours, clockTime, isClosedOn, minutesOf, seasonOn } from "@zhipanda/my-panda/opening-hours";
import { useState } from "react";
import { Pressable, View, type ViewStyle } from "react-native";

import { Text } from "@/components/ui/text";
import { PINK } from "@/design/colors";
import { selectionHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

import { dayWords, weekdayWord } from "./visit";

const DAY_MS = 86_400_000;
const DAYS = 7;
const NEEDLE = 18;

type Season = NonNullable<ReturnType<typeof seasonOn>>;

function Tick({ when, label, className, style }: { when: string; label: string; className?: string; style?: ViewStyle }) {
  return (
    <View className={cn("absolute", className)} style={style}>
      <Text className="font-display tabular-nums">{clockTime(when)}</Text>
      <Text variant="label" className="text-soft">{label}</Text>
    </View>
  );
}

/** When one gets in with which ticket, from the opening to the end of the day. */
function HoursBar({ season, time }: { season: Season; time: string | null }) {
  const { open, afternoonFrom, lastEntry, close } = season;
  const last = lastEntry ?? close;
  const [start, end] = [minutesOf(open), minutesOf(close)];
  const at = (when: string) => ((minutesOf(when) - start) / (end - start)) * 100;
  const span = (from: string, to: string) => `${clockTime(from)} 到 ${clockTime(to)}`;
  return (
    <View className="pt-6">
      <View className="flex-row overflow-hidden bg-ground" style={{ height: 88, borderRadius: 26, borderCurve: "continuous" }}>
        <View className="justify-center px-4" style={{ width: `${at(afternoonFrom ?? last)}%`, backgroundColor: PINK.flat }}>
          <Text className="font-strong" style={{ color: PINK.ink }}>{afternoonFrom ? "上午票" : "可以进"}</Text>
          <Text variant="footnote" className="tabular-nums" style={{ color: PINK.ink }}>{span(open, afternoonFrom ?? last)}</Text>
        </View>
        {afternoonFrom ? (
          <View className="justify-center px-4" style={{ width: `${at(last) - at(afternoonFrom)}%` }}>
            <Text className="font-strong">下午票</Text>
            <Text variant="footnote" className="tabular-nums">{span(afternoonFrom, last)}</Text>
          </View>
        ) : null}
        <View className="flex-1 bg-line" />
      </View>
      {time !== null && time > open && time < close ? (
        <View accessible accessibilityLabel={`现在 ${clockTime(time)}`} className="absolute rounded-pill border-4 border-page bg-ink" style={{ width: NEEDLE + 8, height: NEEDLE + 8, marginLeft: -(NEEDLE + 8) / 2, top: 24 - NEEDLE / 2 - 4, left: `${at(time)}%` }} />
      ) : null}
      <View className="mt-2.5" style={{ height: 46 }}>
        <Tick when={open} label="开门" className="left-0" />
        {afternoonFrom ? <Tick when={afternoonFrom} label="换下午票" className="items-center" style={{ left: `${at(afternoonFrom) - 15}%`, width: "30%" }} /> : null}
        {/* These two are close: side by side, instead of each under its own hour. */}
        <View className="absolute right-0 flex-row gap-3.5">
          {lastEntry ? <Tick when={lastEntry} label="停止进" className="static items-end" /> : null}
          <Tick when={close} label="关门" className="static items-end" />
        </View>
      </View>
    </View>
  );
}

/** Pick a day, and see when one gets in on it. */
export function VisitDay({ hours, timeZone, now }: { hours: VisitHours; timeZone: string; now: Date }) {
  const today = localDay(now, timeZone);
  const [ahead, setAhead] = useState(0);
  const day = today + ahead * DAY_MS;
  const time = ahead === 0 ? localTime(now, timeZone) : null;
  const season = isClosedOn(hours, day) ? null : seasonOn(hours, day);
  return (
    <>
      <View role="radiogroup" accessibilityLabel="哪天去" className="-mx-1.5 flex-row justify-between pt-5">
        {Array.from({ length: DAYS }, (_, index) => {
          const one = new Date(today + index * DAY_MS);
          const on = index === ahead;
          return (
            <Pressable
              key={index}
              role="radio"
              aria-checked={on}
              accessibilityLabel={`${index ? "" : "今天，"}${one.getUTCMonth() + 1} 月 ${one.getUTCDate()} 日，${weekdayWord(one.getTime())}`}
              onPress={() => {
                selectionHaptic();
                setAhead(index);
              }}
              className={cn("flex-1 items-center justify-center active:opacity-60", on && "bg-ink")}
              style={{ height: 68, maxWidth: 56, borderRadius: 24, borderCurve: "continuous" }}
            >
              <Text variant="footnote" className={on ? "text-page" : "text-soft"}>{index ? weekdayWord(one.getTime()) : "今天"}</Text>
              <Text variant="figure" className={cn("tabular-nums", on && "text-page")}>{one.getUTCDate()}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text variant="figure" accessibilityLiveRegion="polite" className="pt-6 tabular-nums">{dayWords(hours, day, time)}</Text>
      {season ? <HoursBar season={season} time={time} /> : null}
    </>
  );
}
