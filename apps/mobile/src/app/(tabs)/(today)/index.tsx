import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useScrollToTop } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { useImperativeHandle, useRef, useState } from "react";
import { type NativeScrollEvent, type NativeSyntheticEvent, Platform, ScrollView, type ScrollViewInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadFailed } from "@/components/load-failed";
import { StatusBarCover } from "@/components/status-bar-cover";
import { MyPandaHero } from "@/features/my-panda/hero";
import { BirthdayFaces, FaceTeaser, FollowedFaces, MoreLinks } from "@/features/my-panda/home-sections";
import { useMyPanda } from "@/features/my-panda/store";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { FollowedChanges } from "@/features/today/followed-changes";
import { useBottomClearance } from "@/lib/bottom-clearance";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { PAGE_COLUMN } from "@/lib/surface";

export default function MyPandaScreen() {
  const insets = useSafeAreaInsets();
  const bottom = useBottomClearance();
  const focused = useIsFocused();
  // The native tab bar makes iOS inset this scroll view by the status bar. The photo is pulled up under it.
  const top = Platform.OS === "ios" ? insets.top : 0;
  const refreshControl = usePullToRefresh();
  const scroll = useRef<ScrollViewInstance>(null);
  function toTop() {
    scroll.current?.scrollTo({ y: -top, animated: true });
  }
  const tab = useRef<{ scrollToTop: () => void }>(null);
  useImperativeHandle(tab, () => ({ scrollToTop: toTop }));
  useScrollToTop(tab);
  const [heroHeight, setHeroHeight] = useState(Infinity);
  const [pastHero, setPastHero] = useState(false);
  const stored = useMyPanda();
  const { data: pandas, isError, refetch } = useQuery(pandaIndexQueryOptions());

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPastHero(event.nativeEvent.contentOffset.y > heroHeight - top - insets.top);
  }

  // A panda that is no longer published leaves the question open again.
  const mine = (stored?.panda && pandas?.find((panda) => panda.id === stored.panda?.id)) || null;

  const failed = isError && !pandas;
  return (
    <>
      {/* A tab that is out of sight must not keep the clock white. */}
      {focused && !pastHero && !failed ? <StatusBar style="light" /> : null}
      <ScrollView
        ref={scroll}
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        // iOS lets a page scroll above 0, where this one starts, only with this on.
        scrollToOverflowEnabled
        refreshControl={refreshControl}
        onScroll={onScroll}
        scrollEventThrottle={64}
        contentContainerStyle={{ paddingBottom: bottom }}
      >
        <View style={{ marginTop: -top }} onLayout={(event) => setHeroHeight(event.nativeEvent.layout.height)}>
          {stored && pandas ? (
            <MyPandaHero mine={mine} pandas={pandas} onSwap={toTop} />
          ) : failed ? (
            <View className="px-gutter" style={[PAGE_COLUMN, { paddingTop: insets.top + 24 }]}>
              <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} />
            </View>
          ) : (
            <View className="bg-black" style={{ height: 620 }} accessibilityLabel="正在加载" />
          )}
        </View>
        <View className="gap-section px-gutter pt-section" style={PAGE_COLUMN}>
          <FaceTeaser />
          <BirthdayFaces pandas={pandas ?? []} />
          <FollowedFaces pandas={pandas ?? []} />
          <FollowedChanges />
          <MoreLinks />
        </View>
      </ScrollView>
      {/* After the scroll view, which iOS looks for as the first child of the tab. */}
      {pastHero ? <StatusBarCover ios /> : null}
    </>
  );
}
