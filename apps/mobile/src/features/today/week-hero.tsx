import { View } from "react-native";

import { PhotoOutline } from "@/components/photo-outline";
import { PressScale } from "@/components/press-scale";
import { RemoteImage } from "@/components/remote-image";
import { Scrim } from "@/components/scrim";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";
import { openPanda } from "@/features/pandas/panda-row";
import { usePandaCover } from "@/lib/covers";
import { RADIUS } from "@/lib/surface";

import type { WeekMemory } from "./week-memory";

/** What happened: "美香、添添、小奇迹回到中国". */
function happened(hero: WeekMemory) {
  const who = hero.pandas.map((panda) => panda.name).join("、");
  if (hero.kind === "home") return `${who}回到中国`;
  if (hero.kind === "arrival") return `${who}到了新家`;
  return `${who} ${hero.years} 岁生日`;
}

/** "2023.11.08": the day it happened, from this year's anniversary and the years since. */
function thenDate(hero: WeekMemory) {
  return `${Number(hero.date.slice(0, 4)) - hero.years}.${hero.date.slice(5, 7)}.${hero.date.slice(8, 10)}`;
}

/** The head of 那年今天: the day it happened over what happened, and the years at the right ("3 周年", "6 岁"). */
export function WeekHero({
  hero,
  height,
}: {
  hero: WeekMemory;
  height: number;
}) {
  const first = hero.pandas[0]!;
  const cover = usePandaCover(first.id);
  const radius = RADIUS.card;
  return (
    <PressScale
      onPress={() => openPanda(first.slug ?? first.id)}
      role="link"
      accessibilityLabel={`${thenDate(hero)}，${happened(hero)}，${hero.years}${hero.kind === "birthday" ? " 岁" : " 周年"}`}
    >
      <View
        style={{
          height,
          borderRadius: radius,
          borderCurve: "continuous",
          overflow: "hidden",
          backgroundColor: semantic.color.light.mediaPlaceholder,
        }}
      >
        {cover ? (
          <RemoteImage
            source={cover}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
            }}
            contentFit="cover"
            transition={200}
            accessible={false}
          />
        ) : null}
        <Scrim id={`week-${first.id}`} height="65%" />
        <View className="absolute right-4 bottom-3.5 left-4 flex-row items-end justify-between gap-3">
          <View className="min-w-0 shrink gap-0.5">
            <Text
              variant="subheadline"
              className="text-on-media/85 tabular-nums"
            >
              {thenDate(hero)}
            </Text>
            <Text
              variant="title"
              className="text-on-media"
              numberOfLines={2}
            >
              {happened(hero)}
            </Text>
          </View>
          <View className="shrink-0 items-end">
            <Text
              variant="figure"
              className="text-on-media"
              numberOfLines={1}
            >
              {hero.years}
            </Text>
            <Text variant="footnote" className="text-on-media/85">
              {hero.kind === "birthday" ? "岁" : "周年"}
            </Text>
          </View>
        </View>
        <PhotoOutline radius={radius} />
      </View>
    </PressScale>
  );
}
