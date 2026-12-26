import { Pressable, View } from "react-native";

import { Band } from "@/components/band";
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

/** Pandas in rows, each in the same pose on the same ground, with its name under it. */
export function Shelf({ pandas, onPress, height = 124, across = ACROSS, chosen }: {
  pandas: readonly OnShelf[];
  onPress: (panda: OnShelf) => void;
  height?: number;
  across?: number;
  /** Where some of them are picked out: the ones that are. */
  chosen?: ReadonlySet<string>;
}) {
  const rows = Array.from({ length: Math.ceil(pandas.length / across) }, (_, row) => pandas.slice(row * across, (row + 1) * across));
  return (
    <View>
      {rows.map((row) => (
        <View key={row[0]!.id} className="pb-3">
          <Band className="absolute inset-x-0 bottom-0" style={{ top: height * 0.86 }} />
          <View className="flex-row">
            {row.map((panda) => {
              const picked = chosen?.has(panda.id);
              return (
                <Pressable
                  key={panda.id}
                  role={chosen ? "checkbox" : "link"}
                  aria-checked={picked}
                  accessibilityLabel={[panda.name, panda.detail].filter(Boolean).join("，")}
                  onPress={() => onPress(panda)}
                  className="items-center pb-4 active:opacity-70"
                  style={{ width: `${100 / across}%` }}
                >
                  <View className="justify-end" style={{ height: height * 1.04 }}>
                    <PandaPicture slug={panda.slug} height={height} />
                  </View>
                  <View className={cn("mt-1.5 max-w-full rounded-pill px-3", picked && "bg-ink")}>
                    <Text className={cn("text-center font-strong", picked && "text-page")} numberOfLines={1}>
                      {panda.name}
                    </Text>
                  </View>
                  {panda.detail ? <Text variant="label" className="text-soft">{panda.detail}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}
