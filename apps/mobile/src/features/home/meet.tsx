import { router } from "expo-router";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { useGround } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Title } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { PhotoCredit, PhotoFrame } from "@/features/portraits/panda-photo";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { type Panda, ageOf } from "@/features/roster/roster";

const GAP = 12;

/** A few pandas to get to know, others every day, on their own photos. The next one looks in from the side. */
export function Meet({ pandas, now }: { pandas: readonly Panda[]; now: Date }) {
  const screen = useWindowDimensions().width;
  const width = Math.round(Math.min(screen, PAGE_WIDTH) * 0.74);
  // On a wide screen the first photo starts where the words do.
  const edge = Math.max(0, (screen - PAGE_WIDTH) / 2) + GUTTER;
  const onLayout = useGround();
  if (pandas.length === 0) return null;
  return (
    <View className="py-12" onLayout={onLayout}>
      <Title className="w-full max-w-120 self-center px-gutter pb-5">今天遇见它们</Title>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={width + GAP} contentContainerStyle={{ paddingHorizontal: edge, gap: GAP }}>
        {pandas.map((panda) => {
          const detail = [ageOf(panda, now), panda.home ? `住在${panda.home.name}` : null].filter(Boolean).join("，");
          return (
            <Pressable
              key={panda.id}
              role="link"
              accessibilityLabel={[panda.name, detail].filter(Boolean).join("，")}
              onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })}
              className="active:opacity-85"
              style={{ width }}
            >
              <PhotoFrame panda={panda} ratio={0.8} radius={32} words>
                <View className="px-5 pb-5">
                  <Text variant="display" role="none" numberOfLines={1} style={{ color: ON_PHOTO.ink }}>{panda.name}</Text>
                  {detail ? <Text style={{ color: ON_PHOTO.ink, opacity: 0.9 }}>{detail}</Text> : null}
                  <PhotoCredit panda={panda} cover />
                </View>
              </PhotoFrame>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
