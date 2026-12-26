import { Pressable, View, useWindowDimensions } from "react-native";

import { Nook } from "@/components/scene";
import { Text } from "@/components/ui/text";

import { PAGE_WIDTH } from "./hero";
import { PandaBust } from "./panda-picture";

export interface OnShelf {
  id: string;
  slug: string;
  name: string;
  /** What stands under the name. */
  detail?: string | null;
}

const ACROSS = 3;
const SIDE = 16;
const GAP = 6;

/** The heads of pandas next to each other, each in its own light, close enough to tell them apart, with the name under it. */
export function Shelf({ pandas, onPress }: { pandas: readonly OnShelf[]; onPress: (panda: OnShelf) => void }) {
  const width = (Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * SIDE) / ACROSS - 2 * GAP;
  const tall = width * 1.08;
  return (
    <View className="flex-row flex-wrap" style={{ paddingHorizontal: SIDE }}>
      {pandas.map((panda) => (
          <Pressable
            key={panda.id}
            role="link"
            accessibilityLabel={[panda.name, panda.detail].filter(Boolean).join("，")}
            onPress={() => onPress(panda)}
            className="items-center pb-5 active:opacity-70"
            style={{ width: width + 2 * GAP }}
          >
            <Nook style={{ width, height: tall }}><PandaBust slug={panda.slug} width={width} tall={tall} /></Nook>
            <Text className="mt-2 max-w-full px-3 text-center font-strong" numberOfLines={1}>{panda.name}</Text>
            {panda.detail ? <Text variant="label" className="text-soft">{panda.detail}</Text> : null}
          </Pressable>
      ))}
    </View>
  );
}
