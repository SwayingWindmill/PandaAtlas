import { Pressable, View, useWindowDimensions } from "react-native";

import { Nook } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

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
export function Shelf({ pandas, onPress, chosen }: {
  pandas: readonly OnShelf[];
  onPress: (panda: OnShelf) => void;
  /** Where some of them are picked out: the ones that are. */
  chosen?: ReadonlySet<string>;
}) {
  const width = (Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * SIDE) / ACROSS - 2 * GAP;
  const tall = width * 1.08;
  return (
    <View className="flex-row flex-wrap" style={{ paddingHorizontal: SIDE }}>
      {pandas.map((panda) => {
        const picked = chosen?.has(panda.id);
        return (
          <Pressable
            key={panda.id}
            role={chosen ? "checkbox" : "link"}
            aria-checked={picked}
            accessibilityLabel={[panda.name, panda.detail].filter(Boolean).join("，")}
            onPress={() => onPress(panda)}
            className="items-center pb-5 active:opacity-70"
            style={{ width: width + 2 * GAP }}
          >
            <Nook style={{ width, height: tall }}><PandaBust slug={panda.slug} width={width} tall={tall} /></Nook>
            <View className={cn("mt-2 max-w-full rounded-pill px-3", picked && "bg-ink")}>
              <Text className={cn("text-center font-strong", picked && "text-page")} numberOfLines={1}>
                {panda.name}
              </Text>
            </View>
            {panda.detail ? <Text variant="label" className="text-soft">{panda.detail}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
