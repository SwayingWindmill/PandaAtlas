import { router } from "expo-router";
import { Pressable, View, useWindowDimensions } from "react-native";

import { Scene } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { Title } from "@/components/words";
import { LIFT } from "@/design/colors";
import { DrawnFace } from "@/features/portraits/drawn-face";
import { PAGE_WIDTH } from "@/features/portraits/hero";
import type { Panda } from "@/features/roster/roster";

import { useFoundToday } from "./today";

/** Today's faces, cut out of paper and laid on their own wall. One that has been found says who it is. */
export function FacesBand({ faces }: { faces: readonly Panda[] }) {
  const found = useFoundToday() ?? 0;
  const done = found >= faces.length;
  const face = (Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * 14 - 2 * 20 - 2 * 8) / 3;
  const title = done ? "今天的三只都认出来了" : "看脸，猜猜是谁";
  if (faces.length < 3) return null;
  return (
    <Pressable role="link" accessibilityLabel={title} onPress={() => router.navigate("/faces")} className="px-3.5 pt-2 active:opacity-90">
      <View className="overflow-hidden px-5 pt-4 pb-4" style={{ borderRadius: 26, borderCurve: "continuous" }}>
        <Scene faces />
        <View className="flex-row items-center justify-between gap-2 pb-2">
          <Title icon="eyes" className="min-w-0 flex-1">{title}</Title>
          {done ? null : (
            <View className="h-10 justify-center rounded-pill bg-ink px-4" style={{ boxShadow: LIFT.button }}>
              <Text className="font-strong text-page">{found > 0 ? `${found}/${faces.length}` : "开始"}</Text>
            </View>
          )}
        </View>
        <View className="flex-row justify-between">
          {faces.map((panda, index) => (
            <View key={panda.id} className="items-center gap-1">
              <DrawnFace slug={panda.slug} width={face} />
              {found > 0 ? <Text className="font-strong">{index < found ? panda.name : " "}</Text> : null}
            </View>
          ))}
        </View>
        {done ? <Text className="pt-2">明天还有三只新的脸。</Text> : null}
      </View>
    </Pressable>
  );
}
