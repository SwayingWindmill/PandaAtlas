import { Pressable, ScrollView, View } from "react-native";
import { useCSSVariable } from "uniwind";

import { Icon } from "@/components/icon";
import { Globe, History, Layers, type LucideIcon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { component } from "@/design/tokens";
import type { MapFilter, MapFilterCounts } from "@/features/map/map-filter";
import { HAIRLINE } from "@/lib/surface";
import { cn } from "@/lib/utils";

export const MAP_BUTTON_SIZE = 44;
const VIEW_CONTROL_WIDTH = 52;
export const MAP_FLOAT_SHADOW = component.mapFloat.shadow;

export function FilterBar({
  active,
  counts,
  onSelect,
}: {
  active: MapFilter;
  counts: MapFilterCounts;
  onSelect: (filter: MapFilter) => void;
}) {
  const showVisited = counts.visited > 0 || active === "visited";
  const pills: { key: MapFilter; label: string }[] = [
    { key: "all", label: counts.all > 0 ? `全部 ${counts.all}` : "全部" },
    { key: "china", label: counts.china > 0 ? `国内 ${counts.china}` : "国内" },
    { key: "overseas", label: counts.overseas > 0 ? `海外 ${counts.overseas}` : "海外" },
    { key: "live", label: "有直播" },
    ...(showVisited ? [{ key: "visited" as const, label: `我去过 ${counts.visited}` }] : []),
    { key: "wild", label: "野生区" },
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-2 px-gutter py-1"
      accessibilityRole="tablist"
    >
      {pills.map((pill) => {
        const selected = active === pill.key;
        return (
          <Pressable
            key={pill.key}
            role="tab"
            aria-selected={selected}
            accessibilityState={{ selected }}
            accessibilityLabel={pill.label}
            hitSlop={4}
            onPress={() => onSelect(pill.key)}
            className={cn(
              "h-9 items-center justify-center rounded-full px-3.5 active:opacity-75 dark:border-hairline dark:border-border",
              selected ? "bg-foreground" : "bg-paper",
            )}
            style={{ boxShadow: MAP_FLOAT_SHADOW }}
          >
            <Text
              variant="subheadline"
              className={cn("font-semibold tabular-nums", selected ? "text-background" : "text-foreground")}
            >
              {pill.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function ViewControls({
  overseas,
  worldView,
  wild,
  timelineOpen,
  onToggleWorld,
  onToggleWild,
  onToggleTimeline,
}: {
  overseas: number;
  worldView: boolean;
  wild: boolean;
  timelineOpen: boolean;
  onToggleWorld: () => void;
  onToggleWild: () => void;
  onToggleTimeline: () => void;
}) {
  return (
    <View
      className="overflow-hidden rounded-control bg-paper dark:border-hairline dark:border-border"
      style={{ width: VIEW_CONTROL_WIDTH, boxShadow: MAP_FLOAT_SHADOW }}
    >
      <Pressable
        role="button"
        accessibilityLabel={worldView ? "回到中国西南" : `查看全球视野${overseas > 0 ? `，含海外 ${overseas} 个地方` : ""}`}
        onPress={onToggleWorld}
        className="items-center justify-center active:opacity-60"
        style={{ height: MAP_BUTTON_SIZE }}
      >
        <Icon icon={Globe} size={21} tone={worldView ? "tint" : "label"} strokeWidth={2} />
      </Pressable>
      <View className="mx-2 bg-border" style={{ height: HAIRLINE }} />
      <Pressable
        role="switch"
        accessibilityLabel="野生区图层"
        aria-checked={wild}
        onPress={onToggleWild}
        className="items-center justify-center active:opacity-60"
        style={{ height: MAP_BUTTON_SIZE }}
      >
        <Icon icon={Layers} size={21} tone={wild ? "tint" : "secondary"} strokeWidth={2} />
      </Pressable>
      <View className="mx-2 bg-border" style={{ height: HAIRLINE }} />
      <Pressable
        role="button"
        accessibilityLabel="分布时间轴"
        accessibilityState={{ selected: timelineOpen }}
        onPress={onToggleTimeline}
        className={cn("items-center justify-center gap-0.5 py-1.5 active:opacity-60", timelineOpen && "bg-highlight-soft")}
        style={{ minHeight: MAP_BUTTON_SIZE }}
      >
        <Icon icon={History} size={19} tone={timelineOpen ? "tint" : "label"} strokeWidth={2} />
        <Text
          variant="footnote"
          allowFontScaling={false}
          numberOfLines={1}
          className={cn("font-medium", timelineOpen ? "text-primary" : "text-foreground")}
        >
          时间轴
        </Text>
      </Pressable>
    </View>
  );
}

export function MapStat({ icon, value, label, tone = "tint" }: { icon: LucideIcon; value: string; label: string; tone?: "tint" | "wild" }) {
  const [wildInk] = useCSSVariable(["--color-map-wild-ink"]).map(String) as [string];
  return (
    <View
      className="min-w-0 flex-1 gap-1 rounded-group bg-card p-row"
      style={{ borderCurve: "continuous" }}
      accessible
      accessibilityLabel={`${label} ${value}`}
    >
      {tone === "wild" ? (
        <Icon icon={icon} size="subhead" color={wildInk} strokeWidth={2} />
      ) : (
        <Icon icon={icon} size="subhead" tone="tint" strokeWidth={2} />
      )}
      <Text variant="stat" role="none" numberOfLines={1}>
        {value}
      </Text>
      <Text variant="footnote" role="none" className="text-muted-foreground" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Floating mode pill sitting cleanly above the peek/half sheet to switch between 全部场馆 and 我去过的. */
export function MapModePill({
  active,
  onSelect,
}: {
  active: MapFilter;
  onSelect: (mode: "all" | "visited") => void;
}) {
  const modes: { key: "all" | "visited"; label: string }[] = [
    { key: "all", label: "全部场馆" },
    { key: "visited", label: "我去过的" },
  ];
  return (
    <View
      role="radiogroup"
      aria-label="地图展示模式"
      className="flex-row rounded-pill bg-paper p-1 dark:border-hairline dark:border-border"
      style={{ boxShadow: component.mapFloat.shadow, borderCurve: "continuous" }}
    >
      {modes.map((mode) => {
        const checked = mode.key === "visited" ? active === "visited" : active !== "visited";
        return (
          <Pressable
            key={mode.key}
            role="radio"
            aria-checked={checked}
            accessibilityState={{ checked }}
            accessibilityLabel={mode.label}
            onPress={() => onSelect(mode.key)}
            className={cn(
              "min-h-11 justify-center rounded-pill px-4 active:opacity-75",
              checked && "bg-foreground",
            )}
            style={{ borderCurve: "continuous" }}
          >
            <Text
              variant="subheadline"
              className={cn("font-semibold", checked ? "text-background" : "text-foreground")}
              numberOfLines={1}
            >
              {mode.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
