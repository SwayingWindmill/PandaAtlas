import { Pressable, View } from "react-native";

import { Nook } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

import { PandaPicture } from "./panda-picture";

export interface OnShelf {
  id: string;
  slug: string;
  name: string;
  /** What stands under the name. */
  detail?: string | null;
}

const ACROSS = 3;

/** Pandas next to each other, each in the same pose in its own light, with its name under it. */
export function Shelf({ pandas, onPress, height = 118, across = ACROSS, chosen }: {
  pandas: readonly OnShelf[];
  onPress: (panda: OnShelf) => void;
  height?: number;
  across?: number;
  /** Where some of them are picked out: the ones that are. */
  chosen?: ReadonlySet<string>;
}) {
  return (
    <View className="flex-row flex-wrap px-4">
      {pandas.map((panda) => {
        const picked = chosen?.has(panda.id);
        return (
          <Pressable
            key={panda.id}
            role={chosen ? "checkbox" : "link"}
            aria-checked={picked}
            accessibilityLabel={[panda.name, panda.detail].filter(Boolean).join("，")}
            onPress={() => onPress(panda)}
            className="items-center px-1.5 pb-5 active:opacity-70"
            style={{ width: `${100 / across}%` }}
          >
            <Nook floor={height * 0.2} className="w-full items-center justify-end" style={{ height: height * 1.2, paddingBottom: height * 0.07 }}>
              <PandaPicture slug={panda.slug} height={height * 0.92} />
            </Nook>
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
