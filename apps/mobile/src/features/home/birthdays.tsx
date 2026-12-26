import { useQuery } from "@tanstack/react-query";
import { fullDate, localDay } from "@zhipanda/my-panda";
import { router } from "expo-router";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/ui/text";
import { Band } from "@/components/words";
import { ON_PHOTO, PINK } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { Round } from "@/features/portraits/panda-photo";
import { type Panda, comingBirthdays } from "@/features/roster/roster";
import { freeCoversQueryOptions } from "@/lib/covers";

const SHOWN = 8;
const BOX = 300;
/** A year is laid out as one that has 29 February. */
const YEAR = 366;
const INK = { color: PINK.ink } as const;

const dayOfYear = (monthDay: string) => Math.round((Date.parse(`2024-${monthDay}T00:00:00Z`) - Date.UTC(2024, 0, 1)) / 86_400_000);

/** The place on the ring, this far out, of a day of the year. January starts at the top. */
function on(day: number, out: number): string {
  const angle = (day / YEAR) * 2 * Math.PI - Math.PI / 2;
  return `${(BOX / 2 + out * Math.cos(angle)).toFixed(1)} ${(BOX / 2 + out * Math.sin(angle)).toFixed(1)}`;
}

/** A line for every panda, outwards from the day it was born on. */
function rays(roster: readonly Panda[]): string {
  const days = new Map<number, number>();
  for (const { birthDate } of roster) {
    const born = fullDate(birthDate);
    if (born) days.set(dayOfYear(born.slice(5)), (days.get(dayOfYear(born.slice(5))) ?? 0) + 1);
  }
  const step = Math.min(9, 50 / Math.max(1, ...days.values()));
  return [...days].flatMap(([day, count]) => Array.from({ length: count }, (_, index) => `M${on(day, 98 + index * step)}L${on(day, 98 + (index + 0.62) * step)}`)).join("");
}

function Ring({ roster, today }: { roster: readonly Panda[]; today: string }) {
  const size = Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * GUTTER;
  const [month, day] = today.split("-").map(Number);
  return (
    <View className="items-center justify-center" style={{ height: size }} accessible accessibilityLabel={`一圈是一年，夏天生日最多。今天是${month}月${day}日`}>
      <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`} style={{ position: "absolute" }}>
        <Path d={rays(roster)} stroke={PINK.ink} strokeWidth={2.6} strokeLinecap="round" />
        <Path d={`M${on(dayOfYear(today), 84)}L${on(dayOfYear(today), 91)}`} stroke={ON_PHOTO.ink} strokeWidth={6} strokeLinecap="round" />
      </Svg>
      <Text variant="title" role="none" style={INK}>{`${month}月${day}日`}</Text>
      <Text variant="footnote" className="font-strong" style={INK}>今天</Text>
    </View>
  );
}

const inDays = (left: number) => (left === 0 ? "今天" : left === 1 ? "明天" : `还有 ${left} 天`);

/** Whose birthday comes next, and when in the year pandas are born. */
export function Birthdays({ roster, now }: { roster: readonly Panda[]; now: Date }) {
  const next = comingBirthdays(roster, now).slice(0, 4 * SHOWN);
  const { data: free } = useQuery(freeCoversQueryOptions(next.map(({ panda }) => panda.id)));
  const coming = next.filter(({ panda }) => free?.includes(panda.id)).slice(0, SHOWN);
  const first = coming[0];
  if (!first) return null;
  const { panda, age, left } = first;
  const today = new Date(localDay(now, "Asia/Shanghai")).toISOString().slice(5, 10);
  return (
    <Band style={{ backgroundColor: PINK.flat, backgroundImage: PINK.lit }}>
      <Text variant="heading" accessibilityRole="header" style={INK}>
        {`${left === 0 ? "就在今天" : left === 1 ? "明天" : `再过 ${left} 天`}，\n${panda.name}满 ${age} 岁`}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-gutter" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingVertical: 24, gap: 18 }}>
        {coming.map((one) => (
          <Pressable
            key={one.panda.id}
            role="link"
            accessibilityLabel={`${one.panda.name}，${inDays(one.left)}满 ${one.age} 岁`}
            onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: one.panda.slug } })}
            className="w-23 items-center active:opacity-70"
          >
            <Round panda={one.panda} size={88} />
            <Text className="pt-2 font-display" numberOfLines={1} style={INK}>{one.panda.name}</Text>
            <Text variant="label" className="tabular-nums" style={INK}>{inDays(one.left)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Ring roster={roster} today={today} />
      <Text className="pt-3 text-center" style={INK}>一根短线，是一只熊猫的生日。夏天最挤。</Text>
    </Band>
  );
}
