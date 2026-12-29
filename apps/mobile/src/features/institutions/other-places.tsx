import type { EarthPoint } from "@zhipanda/world-map";
import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/text";
import { ON_PHOTO } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { type MapHome, farFrom, homeHref } from "@/features/map/homes";
import { PhotoFrame } from "@/features/portraits/panda-photo";

const CARD = { width: 246, height: 198 };

/** Other homes, each on the photo of one who lives there: next to each other, or as `list` under each other. */
export function OtherPlaces({ homes, from, list = false }: { homes: readonly MapHome[]; from: EarthPoint | null; list?: boolean }) {
  const cards = homes.map((home) => {
    const much = `${home.count} 只${from ? `，离这里 ${farFrom(from, home)}` : ""}`;
    return (
      <Pressable key={home.slug} role="link" accessibilityLabel={`${home.home.name}，${much}`} onPress={() => router.push(homeHref(home))} className="active:opacity-85">
        <PhotoFrame panda={home.pandas[0]!} width={list ? "100%" : CARD.width} ratio={list ? 1.7 : CARD.width / CARD.height} radius={30} words>
          <View className="px-4.5 pb-3.5">
            <Text variant="figure" role="none" numberOfLines={1} style={{ color: ON_PHOTO.ink }}>{home.home.name}</Text>
            <Text variant="footnote" numberOfLines={1} className="tabular-nums" style={{ color: ON_PHOTO.ink }}>{much}</Text>
          </View>
        </PhotoFrame>
      </Pressable>
    );
  });
  if (list) return <View className="gap-3 pt-5">{cards}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-gutter grow-0" contentContainerStyle={{ gap: 10, paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 26 }}>
      {cards}
    </ScrollView>
  );
}
