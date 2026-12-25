import { Pressable, View } from "react-native";

import { Chip, ChipRow } from "@/components/chip";
import { SideStrip } from "@/components/side-strip";
import { Text } from "@/components/ui/text";
import { Face } from "@/features/pandas/face";
import type { PandaListItem } from "@/features/pandas/pandas";
import { clearRecentSearches, clearRecentViews, useRecentSearches, useRecentViews } from "@/features/pandas/recent";

function RecentHeader({ title, onClear }: { title: string; onClear: () => void }) {
  return (
    <View className="min-h-11 flex-row items-end justify-between gap-row">
      <Text variant="title" className="min-w-0 flex-1" numberOfLines={1}>
        {title}
      </Text>
      <Pressable
        onPress={onClear}
        role="button"
        accessibilityLabel={`清空${title}`}
        hitSlop={8}
        className="min-h-11 justify-end active:opacity-60"
      >
        <Text variant="body" className="font-semibold underline">
          清空
        </Text>
      </Pressable>
    </View>
  );
}

export function RecentViews({ pandas }: { pandas: readonly PandaListItem[] }) {
  const ids = useRecentViews();
  const byId = new Map(pandas.map((panda) => [panda.id, panda]));
  const items = (ids ?? []).flatMap((id) => byId.get(id) ?? []);
  if (items.length === 0) return null;
  return (
    <View className="gap-stack-tight">
      <RecentHeader title="最近看过" onClear={clearRecentViews} />
      <SideStrip label="最近看过的熊猫">
        {items.map((item) => (
          <Face key={item.id} id={item.id} slug={item.slug} name={item.name} />
        ))}
      </SideStrip>
    </View>
  );
}

export function RecentSearches({ onPick }: { onPick: (query: string) => void }) {
  const queries = useRecentSearches();
  if (!queries || queries.length === 0) return null;
  return (
    <View className="gap-stack-tight">
      <RecentHeader title="最近搜索" onClear={clearRecentSearches} />
      <ChipRow>
        {queries.map((query) => (
          <Chip key={query} label={query} onPress={() => onPick(query)} />
        ))}
      </ChipRow>
    </View>
  );
}
