import { type Href, router } from "expo-router";
import { type ComponentRef, type ReactNode, type Ref, createContext, use, useId, useState } from "react";
import { Platform, Pressable, ScrollView, type ScrollViewProps, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Icon, type IconName } from "@/components/icons";
import { SHEET_OVER, Scene, Sheet } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { ON_PHOTO } from "@/design/colors";
import { useMyPanda } from "@/features/my-panda/store";
import { PandaPicture } from "@/features/portraits/panda-picture";
import { hasPicture } from "@/features/roster/roster";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { useColors } from "@/lib/theme";

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** Signs that lie on a photo are white. */
const OnPhoto = createContext(false);

/** A bare sign to press, with room around it for a finger. */
export function IconButton({ icon, label, color, href, onPress }: { icon: IconName; label: string; color?: string; href?: Href; onPress?: () => void }) {
  const onPhoto = use(OnPhoto);
  return (
    <Pressable role={href ? "link" : "button"} accessibilityLabel={label} onPress={href ? () => router.push(href) : onPress} className="size-11 items-center justify-center active:opacity-60">
      <Icon name={icon} color={color ?? (onPhoto ? ON_PHOTO.ink : undefined)} />
    </Pressable>
  );
}

/** The fan's own panda sits at the foot of a page, and leads home. */
function Companion() {
  const insets = useSafeAreaInsets();
  const mine = useMyPanda()?.panda;
  return (
    <View className="flex-1 justify-end pt-14">
      <View style={{ height: 150 + insets.bottom + 16, paddingBottom: insets.bottom + 16, paddingRight: 22 }} className="items-end justify-end">
        {mine && hasPicture(mine) ? (
          <Pressable role="link" accessibilityLabel={`回到${mine.name}那里`} onPress={() => router.dismissTo("/")} className="active:opacity-80">
            <PandaPicture slug={mine.slug} height={132} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export interface PageProps extends Omit<ScrollViewProps, "children"> {
  title?: string;
  children?: ReactNode;
  /** One of the five places of the app: nothing to go back to. */
  tab?: boolean;
  /** Without the fan's own panda at its foot: the page of a panda is about that one. */
  alone?: boolean;
  /** What stands in the light at the top of the page, over a wall and a floor this high. The rest lies on a sheet over its foot. */
  cover?: { floor: number; content: ReactNode };
  /** Fills the top of the page instead of the wall. */
  photo?: ReactNode;
  /** Signs at the right of the top line. */
  signs?: ReactNode;
  /** What stands at the left of the top line of a tab. */
  line?: ReactNode;
  ref?: Ref<ComponentRef<typeof ScrollView>>;
}

/** Lets what is scrolled away fade out under the clock of the phone. */
function UnderClock() {
  const { top } = useSafeAreaInsets();
  const { page } = useColors();
  const id = useId().replace(/\W/g, "_");
  const height = top + 10;
  return (
    <View aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height }}>
      <Svg width="100%" height={height} viewBox="0 0 1 1" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1={0} y1={0} x2={0} y2={1}>
            <Stop offset={0} stopColor={page} />
            <Stop offset={top / height} stopColor={page} stopOpacity={0.94} />
            <Stop offset={1} stopColor={page} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={1} height={1} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** A page: a way back or a line at the top, its title, and what it has to say. */
export function Page({ title, children, tab = false, alone = false, cover, photo, signs, line, ref, ...scroll }: PageProps) {
  const insets = useSafeAreaInsets();
  const refreshControl = usePullToRefresh();
  const [away, setAway] = useState(false);
  const top =
    tab && title ? null : (
      <View className="min-h-11 w-full max-w-120 flex-row items-center justify-between self-center pr-2.5" style={{ paddingLeft: tab ? 22 : 8 }}>
        {tab ? <View className="min-w-0 flex-1">{line}</View> : <IconButton icon="back" label="回去" onPress={goBack} />}
        <View className="flex-row">{signs}</View>
      </View>
    );
  const rest = (
    <View className="w-full max-w-120 grow self-center" style={{ paddingBottom: tab ? 32 : 0 }}>
      <View className="px-gutter">
        {title ? (
          <View className="flex-row items-start justify-between pt-2 pb-5">
            <Text variant="display" accessibilityRole="header" className="min-w-0 flex-1">
              {title}
            </Text>
            {tab ? <View className="-mr-3 flex-row">{signs}</View> : null}
          </View>
        ) : null}
        {children}
      </View>
      {tab || alone ? null : <Companion />}
    </View>
  );
  return (
    <View className="flex-1 bg-page">
      <ScrollView
        ref={ref}
        className="flex-1"
        refreshControl={Platform.OS === "web" ? undefined : refreshControl}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={cover ? ({ nativeEvent }) => setAway(nativeEvent.contentOffset.y > 12) : undefined}
        {...scroll}
        contentContainerStyle={[{ width: "100%", minHeight: "100%", flexGrow: 1, paddingTop: cover ? 0 : insets.top + 6 }, scroll.contentContainerStyle]}
      >
        {cover ? (
          <>
            <View style={{ paddingTop: insets.top + 6, paddingBottom: SHEET_OVER }}>
              {photo ? (
                <>
                  {photo}
                  <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: ON_PHOTO.foot }]} />
                  <View aria-hidden style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top + 96, backgroundImage: ON_PHOTO.head }} />
                </>
              ) : <Scene floor={cover.floor + SHEET_OVER} />}
              <OnPhoto value={photo !== undefined}>{top}</OnPhoto>
              <View className="w-full max-w-120 self-center">{cover.content}</View>
            </View>
            <Sheet>{rest}</Sheet>
          </>
        ) : (
          <>
            {top}
            {rest}
          </>
        )}
      </ScrollView>
      {cover && !away ? null : <UnderClock />}
    </View>
  );
}
