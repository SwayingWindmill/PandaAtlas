import { router } from "expo-router";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Text } from "@/components/ui/text";
import { Title } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { PhotoCredit, PhotoFrame } from "@/features/portraits/panda-photo";
import { PAGE_WIDTH } from "@/features/portraits/hero";
import { type Panda, ageOf } from "@/features/roster/roster";

const GAP = 12;

/** A few pandas to get to know, others every day, on their own photos. The next one looks in from the side. */
export function Meet({ pandas, now }: { pandas: readonly Panda[]; now: Date }) {
  const width = Math.round(Math.min(useWindowDimensions().width, PAGE_WIDTH) * 0.74);
  if (pandas.length === 0) return null;
  return (
    <View className="pt-10">
      <Title className="px-gutter pb-4">今天遇见它们</Title>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={width + GAP} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: GAP }}>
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
              <PhotoFrame id={panda.id} name={panda.name} ratio={0.8} radius={26} words>
                <View className="px-5 pb-5">
                  <Text variant="display" role="none" numberOfLines={1} style={{ color: ON_PHOTO.ink }}>{panda.name}</Text>
                  {detail ? <Text style={{ color: ON_PHOTO.ink, opacity: 0.9 }}>{detail}</Text> : null}
                  <PhotoCredit id={panda.id} />
                </View>
              </PhotoFrame>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
