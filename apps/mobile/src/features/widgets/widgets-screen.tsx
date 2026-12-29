import { useQuery } from "@tanstack/react-query";
import { router, useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Icon } from "@/components/icons";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Choices, Title, Words } from "@/components/words";
import { LIFT, PINK, TILE } from "@/design/colors";
import { useFollowed } from "@/features/engagement/favorites";
import { useMyPanda, useNow } from "@/features/my-panda/store";
import { newsQueryOptions } from "@/features/news/load";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { Round } from "@/features/portraits/panda-photo";
import { rosterQueryOptions } from "@/features/roster/roster";
import { useColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { large, lookAtHomeScreen } from "./bridge";
import { type Moment, type Picture, askMoments, awakeMoments, mineMoments, stillMoment, strangerMoments, watched } from "./frames";
import { homeWidgets } from "./home-widgets";
import { Tile } from "./pictures";
import type { TileSize } from "./tile";

const MARK = "M14.5 2.5C7.5 1.5 2 9 1.5 17.5c-.4 7 5.5 10.5 10 6.5 3-2.6 2.5-5.5 5-9.5C20 9 20.5 3.3 14.5 2.5z";
const SIZES: Readonly<Record<TileSize, { width: number; height: number; label: string }>> = {
  small: { width: 158, height: 158, label: "小的" },
  medium: { width: 338, height: 158, label: "长的" },
  large: { width: 338, height: 354, label: "大的" },
};
const STAGE = 246;

interface Kind { name: string; title: string; told: string; sizes: readonly TileSize[]; moment: Moment | undefined }

/** One kind of widget on something like a home screen. */
function Sample({ kind: { name, title, told, sizes, moment }, width, ask }: { kind: Kind; width: number; ask: boolean }) {
  const [size, setSize] = useState<TileSize>("medium");
  const room = SIZES[size];
  // All of the large one, or as much as goes beside each other.
  const scale = Math.min(1, (width - 40) / room.width, (STAGE - 28) / room.height);
  const picture: Picture | undefined = moment && ((size === "small" ? moment.pictures["Who"] : undefined) ?? moment.pictures[""]);
  return (
    <View style={{ width }}>
      <View className="items-center justify-center" style={{ height: STAGE, backgroundImage: TILE.wall }}>
        {picture ? (
          <View style={{ width: room.width * scale, height: room.height * scale, borderRadius: 24, borderCurve: "continuous", boxShadow: LIFT.photo }}>
            <View style={{ borderRadius: 24, borderCurve: "continuous", overflow: "hidden" }}><Tile picture={picture} size={size} width={room.width * scale} height={room.height * scale} /></View>
          </View>
        ) : null}
      </View>
      <View className="px-gutter pt-4">
        <Title>{title}</Title>
        <Text className="text-soft">{told}</Text>
        {ask ? (
          <View className="pt-1">
            {sizes.length > 1 ? <Choices label={`${title}的大小`} value={size} onChange={setSize} options={sizes.map((value) => ({ value, label: SIZES[value].label }))} /> : <View className="h-12" />}
            <View className="pt-2 pb-7"><Words main wide label="放到桌面" accessibilityLabel={`把${title}放到桌面`} onPress={() => void homeWidgets?.pin?.(name + (size === "small" ? "Small" : size === "large" ? "Large" : ""))} /></View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const STEPS = Platform.OS === "android"
  ? { title: "手动放上去", steps: ["长按桌面的空白处", "点“小组件”或“窗口小工具”", "找到“吱熊猫”，长按一个拖到桌面"] }
  : { title: "在 iPhone 上", steps: ["长按桌面的空白处", "点左上角“编辑”，再点“添加小组件”", "找到“吱熊猫”，左右滑着选"] };

/** What a fan can put on the home screen, and how. */
export function WidgetsScreen() {
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
  const colors = useColors();
  const now = useNow();
  const focused = useIsFocused();
  const [shown, setShown] = useState(0);
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const { data: news } = useQuery(newsQueryOptions());
  const chosen = useMyPanda()?.panda;
  const followed = useFollowed().ids;
  // Only the launcher knows when a widget was put there.
  useEffect(() => {
    if (!focused || !homeWidgets) return;
    const timer = setInterval(lookAtHomeScreen, 2000);
    return () => clearInterval(timer);
  }, [focused]);
  const mine = roster?.find(({ id }) => id === chosen?.id);
  const span = { now: now.getTime(), days: 1 };
  const kinds: Kind[] = roster ? [
    { name: "MyPanda", title: "我的熊猫", told: "平时是它的名字，有事时是数字。", sizes: ["small", "medium", "large"], moment: mine ? mineMoments(mine, news ?? [], span)[0] : chosen ? stillMoment(chosen, span.now) : strangerMoments(roster, large, span)[0] },
    { name: "WhoIsUp", title: "谁醒着", told: "四只熊猫，谁在吃，谁在歇。", sizes: ["medium"], moment: awakeMoments(watched(roster, followed ?? new Set(), mine?.id, large), span)[0] },
    { name: "DailyFace", title: "每天一题", told: "桌面上就能认，认完换成它的名字。", sizes: ["small", "medium"], moment: askMoments(roster.filter(large), span)[0] },
  ] : [];
  const canPin = homeWidgets?.canPin?.() ?? false;
  return (
    <Page title="把它放到桌面">
      {roster ? (
        <>
          <View className="-mx-gutter">
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width }} scrollEventThrottle={32} onScroll={({ nativeEvent: { contentOffset: { x } } }) => setShown(Math.round(x / width))}>
              {kinds.map((kind) => <Sample key={kind.name} kind={kind} width={width} ask={canPin} />)}
            </ScrollView>
          </View>
          <View className={cn("flex-row justify-center gap-2.5 pb-5", !canPin && "pt-5")} aria-hidden>
            {kinds.map(({ name }, index) => <Svg key={name} width={11} height={14} viewBox="0 0 22 28"><Path d={MARK} fill={index === shown ? colors.ink : colors.line} /></Svg>)}
          </View>
          <Pressable role="link" accessibilityLabel={chosen ? `桌面上放谁，现在是${chosen.name}` : "桌面上放谁，还没选"} onPress={() => router.push("/choose?then=widgets")} className="min-h-17 flex-row items-center gap-3 active:opacity-60">
            {chosen ? <Round panda={chosen} size={48} /> : <Icon name="panda" size={28} />}
            <Text className="flex-1 font-strong">桌面上放谁</Text>
            <Text className="text-soft">{chosen?.name ?? "挑一只"}</Text>
            <Icon name="go" size={20} />
          </Pressable>
          <Title className="pt-6 pb-2">{canPin ? "按钮没反应的话" : STEPS.title}</Title>
          {STEPS.steps.map((step, index) => (
            <View key={step} className="flex-row gap-3.5 py-2.5">
              <Text variant="title" role="none" className="w-5" style={{ color: PINK.flat }}>{String(index + 1)}</Text>
              <Text className="min-w-0 flex-1 pt-1">{step}</Text>
            </View>
          ))}
        </>
      ) : isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">熊猫正在过来</Text>}
    </Page>
  );
}
