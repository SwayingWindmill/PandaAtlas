import { router } from "expo-router";
import { Pressable, View, useWindowDimensions } from "react-native";

import { Band } from "@/components/band";
import { Text } from "@/components/ui/text";
import { PALETTE } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { EyeFace } from "@/features/portraits/eye-face";
import { PAGE_WIDTH } from "@/features/portraits/hero";
import type { Panda } from "@/features/roster/roster";

import { useFoundToday } from "./today";

/** Today's faces, on the dark part of a page. One that has been found says who it is. */
export function FacesBand({ faces }: { faces: readonly Panda[] }) {
  const found = useFoundToday() ?? 0;
  const done = found >= faces.length;
  const face = (Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * GUTTER - 2 * 16) / 3;
  if (faces.length < 3) return null;
  return (
    <Pressable role="link" accessibilityLabel={done ? "今天的三只都认出来了，再来三只" : "只看眼圈，猜猜是谁"} onPress={() => router.navigate("/faces")} className="active:opacity-90">
      <Band tone="bg-stage" className="gap-5 px-gutter pt-7 pb-6">
      <Text variant="title" className="text-on-stage">
        {done ? "今天的三只都认出来了" : "只看眼圈，猜猜是谁"}
      </Text>
      <View className="flex-row justify-between">
        {faces.map((panda, index) => (
          <View key={panda.id} className="items-center gap-2">
            <EyeFace slug={panda.slug} width={face} />
            {found > 0 ? <Text className="font-strong text-on-stage">{index < found ? panda.name : " "}</Text> : null}
          </View>
        ))}
      </View>
      <View className="h-13 items-center justify-center rounded-pill" style={{ backgroundColor: PALETTE.light.page }}>
        <Text className="font-strong" style={{ color: PALETTE.light.ink }}>
          {done ? "再来三只" : found > 0 ? "接着猜" : "猜今天的三只"}
        </Text>
      </View>
      </Band>
    </Pressable>
  );
}
