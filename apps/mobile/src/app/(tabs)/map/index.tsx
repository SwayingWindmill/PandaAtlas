import { Stack, router, useLocalSearchParams } from "expo-router";
import { BottomTabBarHeightContext } from "expo-router/js-tabs";
import { use, useEffect } from "react";
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadFailed } from "@/components/load-failed";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { component } from "@/design/tokens";
import { FilterBar, MapModePill, ViewControls } from "@/features/map/map-controls";
import type { MapFilter } from "@/features/map/map-filter";
import { CloseButton, Overview, PlaceSheet, WildSheet } from "@/features/map/map-sheets";
import { TimelineBlock, YearSheet } from "@/features/map/map-timeline-sheet";
import { useMapScreen } from "@/features/map/use-map-screen";
import { VenueMap } from "@/features/map/venue-map";
import { WILD_AREAS } from "@/features/map/wild";

export default function MapTabScreen() {
  const insets = useSafeAreaInsets();
  const tabBar = use(BottomTabBarHeightContext);
  const window = useWindowDimensions();
  const params = useLocalSearchParams<{ filter?: string }>();
  const initialFilter: MapFilter = params.filter === "visited" ? "visited" : "all";

  const bottomSafeInset =
    Platform.OS === "ios"
      ? insets.bottom + 54
      : Platform.OS === "web"
        ? insets.bottom + component.tabBar.webHeight
        : (tabBar ?? insets.bottom);

  const map = useMapScreen(insets.top, bottomSafeInset, window.width, window.height, initialFilter);
  const { sheetHeight, halfHeight, applyVisitedFilter } = map;

  useEffect(() => {
    if (params.filter !== "visited") return;
    applyVisitedFilter();
    router.setParams({ filter: undefined });
  }, [applyVisitedFilter, params.filter]);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    height: sheetHeight.get(),
  }));

  const modePillAnimatedStyle = useAnimatedStyle(() => {
    const height = sheetHeight.get();
    return {
      bottom: Math.min(height, halfHeight) + 12,
      opacity: Math.min(1, Math.max(0, 1 - (height - halfHeight) / 48)),
    };
  });

  const timelineActive = map.timelineOpen || map.year !== undefined;
  const showModePill = Boolean(
    map.view &&
      !timelineActive &&
      !map.place &&
      !map.wildArea &&
      map.filter !== "wild" &&
      map.sheetSnap !== "expanded",
  );
  const showOverviewSummary = Boolean(map.view && !map.place && !map.wildArea && !timelineActive);
  const overviewTitle =
    map.filter === "wild"
      ? `野生栖息地 · ${WILD_AREAS.length} 片`
      : map.filter === "visited"
        ? `已打卡足迹 · ${map.filteredItems.length} 处`
        : map.filter === "china"
          ? `国内场馆 · ${map.filteredItems.length} 处`
          : map.filter === "overseas"
            ? `海外场馆 · ${map.filteredItems.length} 处`
            : map.filter === "live"
              ? `有直播场馆 · ${map.filteredItems.length} 处`
              : `全部场馆 · ${map.filteredItems.length} 处`;

  const timelineBlock = map.timeline ? (
    <TimelineBlock
      timeline={map.timeline}
      index={map.index}
      onIndex={map.selectYear}
      playing={map.playing}
      onPlay={map.play}
      subtitle={
        map.year === undefined
          ? `${map.view?.items.filter((item) => item.residentCount > 0).length ?? 0} 个场馆有熊猫`
          : `这一年 ${map.yearEvents.length} 件事　拖动或播放`
      }
    />
  ) : null;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ headerShown: false, title: "地图" }} />

      <View testID="panda-world-map" className="absolute inset-0" {...map.handlers}>
        {map.viewport && map.camera && map.view ? (
          <>
            <Pressable accessible={false} onPress={map.clearSelection} className="absolute inset-0" />
            <VenueMap
              items={map.visibleItems}
              camera={map.camera}
              viewport={map.viewport}
              selectedId={map.place?.id ?? null}
              onSelect={map.onMarker}
              wild={map.showWild ? WILD_AREAS : []}
              selectedWildId={map.wildArea?.range.id ?? null}
              onSelectWild={map.onWild}
              year={map.yearView}
              visitedIds={map.visitedItemIds}
              dimUnvisited={map.filter === "visited"}
            />
          </>
        ) : (
          <View className="flex-1 bg-map-water" />
        )}
      </View>

      {timelineActive ? null : (
        <View className="absolute inset-x-0" style={{ top: insets.top + 8 }} pointerEvents="box-none">
          <FilterBar active={map.filter} counts={map.filterCounts} onSelect={map.setFilter} />
        </View>
      )}

      {map.viewport && map.view ? (
        <View
          className="absolute right-gutter items-end"
          style={{ top: insets.top + 60 }}
          pointerEvents="box-none"
        >
          <ViewControls
            overseas={map.overseas}
            worldView={map.worldView}
            wild={map.layers.wild}
            timelineOpen={timelineActive}
            onToggleWorld={map.toggleWorldView}
            onToggleWild={map.toggleWild}
            onToggleTimeline={map.toggleTimeline}
          />
        </View>
      ) : null}

      {showModePill ? (
        <Animated.View
          className="absolute inset-x-0 items-center"
          style={modePillAnimatedStyle}
          pointerEvents="box-none"
        >
          <MapModePill active={map.filter} onSelect={map.setFilter} />
        </Animated.View>
      ) : null}

      <Animated.View
        className="absolute inset-x-0 bottom-0 rounded-t-card bg-paper dark:border-t-hairline dark:border-border"
        style={[
          sheetAnimatedStyle,
          {
            boxShadow: component.mapFloat.sheetShadow,
            borderCurve: "continuous",
          },
        ]}
      >
        <View {...map.sheetResponder.panHandlers}>
          <Pressable
            role="button"
            accessibilityLabel={map.sheetSnap === "expanded" ? "收起面板" : "调整面板高度"}
            onPress={map.cycleSheet}
            className="min-h-11 justify-center px-gutter pt-2.5 pb-2 active:opacity-75"
          >
            <View className="self-center rounded-full bg-tertiary-foreground" style={{ width: 36, height: 5, opacity: 0.6 }} />
            {showOverviewSummary ? (
              <View className="mt-2 flex-row items-center justify-between gap-2">
                <Text variant="subheadline" className="font-semibold text-foreground tabular-nums" numberOfLines={1}>
                  {overviewTitle}
                </Text>
                <Text variant="footnote" className="font-semibold text-primary">
                  {map.sheetSnap === "expanded" ? "收起" : "展开"}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <ScrollView
          scrollEnabled={map.sheetSnap !== "peek"}
          contentContainerClassName="px-gutter pt-stack-tight"
          contentContainerStyle={{ paddingBottom: bottomSafeInset + 20 }}
        >
          {map.view ? (
            map.place ? (
              <PlaceSheet item={map.place} liveMeta={map.featuredLiveMeta} onClose={map.clearSelection} />
            ) : map.wildArea ? (
              <WildSheet area={map.wildArea} nearVenues={map.nearVenues} onClose={map.clearSelection} />
            ) : timelineActive ? (
              <View className="gap-stack-tight">
                <View className="flex-row items-center justify-between">
                  <Text variant="title" role="heading">
                    分布时间轴
                  </Text>
                  <CloseButton label="关闭时间轴" onPress={map.closeTimeline} />
                </View>
                {map.year !== undefined ? (
                  <YearSheet timelineBlock={timelineBlock} events={map.yearEvents} pandaIdBySlug={map.pandaIdBySlug} />
                ) : timelineBlock ? (
                  timelineBlock
                ) : (
                  <Skeleton className="h-28 w-full rounded-group" accessibilityLabel="正在加载时间轴" />
                )}
              </View>
            ) : (
              <Overview
                view={map.view}
                filter={map.filter}
                filteredItems={map.filteredItems}
                wildShown={map.layers.wild}
                visitedVenueCount={map.filterCounts.visited}
                visitedThisYearCount={map.visitedThisYearCount}
                seenCount={map.seenCount}
                lastVisitedByInstitution={map.lastVisitedByInstitution}
                lastVisitedByPlace={map.lastVisitedByPlace}
                thisYear={map.thisYear}
                onResetFilter={() => map.setFilter("all")}
                onChoose={map.choose}
                onWild={map.onWild}
              />
            )
          ) : map.failed ? (
            <LoadFailed message="地图暂时打不开。" onRetry={() => void map.refetch()} />
          ) : (
            <View className="gap-stack" accessibilityLabel="正在加载地图">
              <Skeleton className="h-12 w-full rounded-group" />
              <View className="flex-row gap-2.5">
                <Skeleton className="h-11 flex-1 rounded-pill" />
                <Skeleton className="h-11 flex-1 rounded-pill" />
              </View>
              <Skeleton className="h-40 w-full rounded-group" />
            </View>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}
