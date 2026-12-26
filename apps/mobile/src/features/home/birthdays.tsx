import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Title } from "@/components/words";
import { GUTTER } from "@/design/tokens";
import { PhotoFrame } from "@/features/portraits/panda-photo";
import { type Panda, comingBirthdays } from "@/features/roster/roster";

/** Farther off than this is not soon. */
const SOON = 90;
const SHOWN = 10;
const WIDTH = 116;

const inDays = (left: number) => (left === 0 ? "就是今天" : left === 1 ? "明天" : `还有 ${left} 天`);

/** Whose birthday comes next, nearest first. */
export function Birthdays({ roster, now }: { roster: readonly Panda[]; now: Date }) {
  const next = comingBirthdays(roster, now).filter(({ left }) => left <= SOON).slice(0, SHOWN);
  if (next.length === 0) return null;
  return (
    <View className="pt-10">
      <Title icon="cake" className="px-gutter pb-4">快过生日了</Title>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
        {next.map(({ panda, age, left }) => (
          <Pressable
            key={panda.id}
            role="link"
            accessibilityLabel={`${panda.name}，${inDays(left)}满 ${age} 岁`}
            onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })}
            className="active:opacity-80"
            style={{ width: WIDTH }}
          >
            <PhotoFrame id={panda.id} name={panda.name} ratio={1} />
            <Text className="pt-2 font-strong" numberOfLines={1}>{panda.name}</Text>
            <Text variant="label" className="text-soft tabular-nums">{`${inDays(left)}满 ${age} 岁`}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
