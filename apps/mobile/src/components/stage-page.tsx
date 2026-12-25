import { useIsFocused } from "expo-router";
import { useScrollToTop } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, createContext, use, useImperativeHandle, useRef, useState } from "react";
import { type NativeScrollEvent, type NativeSyntheticEvent, Platform, ScrollView, type ScrollViewInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { StatusBarCover } from "@/components/status-bar-cover";
import { useBottomClearance } from "@/lib/bottom-clearance";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { PAGE_COLUMN } from "@/lib/surface";

const StageTop = createContext<() => void>(() => undefined);

/** Scrolls the page a stage stands on back to its top. */
export function useStageTop(): () => void {
  return use(StageTop);
}

/**
 * A tab root that opens on a dark stage, which runs under the status bar, with the rest of the page below it.
 * Its stack has no bar on any platform; the stage pads its own content by the top inset.
 */
export function StagePage({
  stage,
  lightStage = false,
  children,
}: {
  stage: ReactNode;
  /** The stage is the page ground for now, as when it only says that loading failed. */
  lightStage?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const bottom = useBottomClearance();
  const focused = useIsFocused();
  const refreshControl = usePullToRefresh();
  // The native tab bar makes iOS inset this scroll view by the status bar. The stage is pulled up under it.
  const top = Platform.OS === "ios" ? insets.top : 0;
  const scroll = useRef<ScrollViewInstance>(null);
  function toTop() {
    scroll.current?.scrollTo({ y: -top, animated: true });
  }
  const tab = useRef<{ scrollToTop: () => void }>(null);
  useImperativeHandle(tab, () => ({ scrollToTop: toTop }));
  useScrollToTop(tab);
  const [stageHeight, setStageHeight] = useState(Infinity);
  const [pastStage, setPastStage] = useState(false);

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPastStage(event.nativeEvent.contentOffset.y > stageHeight - top - insets.top);
  }

  return (
    <>
      {/* A tab that is out of sight must not keep the clock white. */}
      {focused && !pastStage && !lightStage ? <StatusBar style="light" /> : null}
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
        <View style={{ marginTop: -top }} onLayout={(event) => setStageHeight(event.nativeEvent.layout.height)}>
          <StageTop value={toTop}>{stage}</StageTop>
        </View>
        <View className="gap-section px-gutter pt-section" style={PAGE_COLUMN}>
          {children}
        </View>
      </ScrollView>
      {/* After the scroll view, which iOS looks for as the first child of the tab. */}
      {pastStage ? <StatusBarCover ios /> : null}
    </>
  );
}
