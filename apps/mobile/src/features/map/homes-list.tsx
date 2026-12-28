import type { EarthPoint } from "@zhipanda/world-map";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { IconButton, Page } from "@/components/page";
import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { Round } from "@/features/portraits/panda-photo";
import { useBackToClose } from "@/lib/use-back-to-close";

import { type MapHome, doingLine, farFrom } from "./homes";

const WHERE = [
  { value: "all", label: "全部" },
  { value: "china", label: "国内" },
  { value: "abroad", label: "国外" },
  { value: "live", label: "有直播" },
] as const;
type Where = (typeof WHERE)[number]["value"];
const IS: Record<Where, (home: MapHome) => boolean> = {
  all: () => true,
  china: ({ home }) => !home.abroad,
  abroad: ({ home }) => home.abroad,
  live: ({ home }) => home.stream !== null,
};

/** The same homes one under the other, for whom a map is not the way to look. */
export function HomesList({ homes, now, you, onPick, onClose }: { homes: readonly MapHome[]; now: Date; you: EarthPoint | null; onPick: (home: MapHome) => void; onClose: () => void }) {
  const [where, setWhere] = useState<Where>("all");
  useBackToClose(true, onClose);
  return (
    <Page tab title={`${homes.length} 个地方`} signs={<IconButton icon="cross" label="回到地图" onPress={onClose} />}>
      <TabsRow label="哪里的" value={where} options={WHERE} onChange={setWhere} />
      <View className="pt-3">
        {homes.filter(IS[where]).map((home) => {
          const [face, doing, much] = [home.pandas[0], doingLine(home, now), you ? farFrom(you, home) : `${home.count} 只`];
          return (
            <Pressable key={home.slug} role="button" accessibilityLabel={[home.home.name, `${home.count} 只熊猫`, you ? `离你 ${much}` : null, doing].filter(Boolean).join("，")} onPress={() => onPick(home)} className="flex-row items-center gap-3.5 py-2.5 active:opacity-70">
              {face ? <Round panda={face} size={62} /> : null}
              <View className="min-w-0 flex-1">
                <Text variant="headline" role="none" numberOfLines={2}>{home.home.name}</Text>
                {doing ? <Text variant="footnote" className="text-soft tabular-nums">{doing}</Text> : null}
              </View>
              <Text variant="figure" className="font-display tabular-nums">{much}</Text>
            </Pressable>
          );
        })}
      </View>
    </Page>
  );
}
