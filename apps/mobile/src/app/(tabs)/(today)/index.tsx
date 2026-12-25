import { useScrollToTop } from "expo-router/react-navigation";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, type ScrollViewInstance, View } from "react-native";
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
  const refreshControl = usePullToRefresh();
  const scroll = useRef<ScrollViewInstance>(null);
  useScrollToTop(scroll);
  const [heroHeight, setHeroHeight] = useState(Infinity);
  const [pastHero, setPastHero] = useState(false);
  const stored = useMyPanda();
  const { data: pandas, isError, refetch } = useQuery(pandaIndexQueryOptions());

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPastHero(event.nativeEvent.contentOffset.y > heroHeight - insets.top);
  }

  // A panda that is no longer published leaves the question open again.
  const mine = (stored?.panda && pandas?.find((panda) => panda.id === stored.panda?.id)) || null;

  return (
    <>
      {pastHero ? <StatusBarCover /> : null}
      <ScrollView
        ref={scroll}
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="never"
        refreshControl={refreshControl}
        onScroll={onScroll}
        scrollEventThrottle={64}
        contentContainerStyle={{ paddingBottom: bottom }}
      >
        <View onLayout={(event) => setHeroHeight(event.nativeEvent.layout.height)}>
          {stored && pandas ? (
            <MyPandaHero mine={mine} pandas={pandas} pastHero={pastHero} onSwap={() => scroll.current?.scrollTo({ y: 0, animated: true })} />
          ) : isError && !pandas ? (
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
    </>
  );
}
