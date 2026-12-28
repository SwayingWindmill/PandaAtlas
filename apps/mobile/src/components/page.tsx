import { type Href, router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { type ComponentRef, type ReactNode, type Ref, createContext, use, useEffect, useId, useState } from "react";
import { type LayoutChangeEvent, Platform, Pressable, type ScrollView, type ScrollViewProps, View } from "react-native";
import Animated, { type SharedValue, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/icons";
import { Text, TextClassContext } from "@/components/ui/text";
import { ON_PHOTO, contrastRatio, seeThrough } from "@/design/colors";
import { useMyPanda } from "@/features/my-panda/store";
import { Round } from "@/features/portraits/panda-photo";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { useColors } from "@/lib/theme";

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** Signs that lie on a photo are white. */
export const OnPhoto = createContext(false);

const Scrolled = createContext<SharedValue<number> | null>(null);
/** How far down the page around this is scrolled. */
export function useScrolled(): SharedValue<number> {
  const none = useSharedValue(0);
  return use(Scrolled) ?? none;
}

/** A part of a page and the colour it lies on; none is the colour of the page. Its cover is above everything. */
interface Ground { top: number; color?: string }
const Grounds = createContext<((change: (parts: Parts) => Parts) => void) | null>(null);
/** Has the strip under the clock take this colour while this part is there. For the view of the part itself. */
export function useGround(color?: string, cover = false): (event: LayoutChangeEvent) => void {
  const part = useId();
  const tell = use(Grounds);
  const [top, setTop] = useState<number>();
  useEffect(() => {
    if (top === undefined) return;
    tell?.((parts) => ({ ...parts, [part]: { top, color } }));
    return () => tell?.(({ [part]: _, ...others }) => others);
  }, [tell, part, top, color]);
  return ({ nativeEvent: { layout } }) => setTop(cover ? -Infinity : layout.y);
}

/** The bar with the five places floats over the foot of a page. */
export const TAB_BAR = 66;
export const useTabBarRoom = () => Math.max(useSafeAreaInsets().bottom, 14) + TAB_BAR;

/** A bare sign to press, with room around it for a finger. */
export function IconButton({ icon, label, color, href, onPress, on }: { icon: IconName; label: string; color?: string; href?: Href; onPress?: () => void; on?: boolean }) {
  const onPhoto = use(OnPhoto);
  return (
    <Pressable role={href ? "link" : "button"} accessibilityLabel={label} aria-pressed={on} onPress={href ? () => router.push(href) : onPress} className="size-11 items-center justify-center active:opacity-60">
      <Icon name={icon} color={color ?? (onPhoto ? ON_PHOTO.ink : undefined)} filled={on} />
    </Pressable>
  );
}

/** The fan's own panda sits at the foot of a page, and leads home. */
function Companion() {
  const insets = useSafeAreaInsets();
  const mine = useMyPanda()?.panda;
  return (
    <View className="flex-1 items-end justify-end pt-16 pr-gutter" style={{ paddingBottom: insets.bottom + 20 }}>
      {mine ? (
        <Pressable role="link" accessibilityLabel={`回到${mine.name}那里`} onPress={() => router.dismissTo("/")} className="active:opacity-80">
          <Round panda={mine} size={84} ring={4} />
        </Pressable>
      ) : null}
    </View>
  );
}

export interface PageProps extends Omit<ScrollViewProps, "children" | "onScroll"> {
  title?: string;
  children?: ReactNode;
  /** One of the five places of the app: nothing to go back to. */
  tab?: boolean;
  /** Its parts go from side to side, each on its own colour: see Band. */
  bands?: boolean;
  /** Without the fan's own panda at its foot: the page of a panda is about that one. */
  alone?: boolean;
  /** Fills the top of the page, up under the clock. */
  cover?: ReactNode;
  /** One dark colour under all of the page, with everything on it in white. */
  colour?: string;
  /** Floats over the foot of the page. */
  foot?: ReactNode;
  /** Where the page itself has something to go back to first. */
  onBack?: () => void;
  /** Signs at the right of the top line. */
  signs?: ReactNode;
  /** How far down it was scrolled, now and then. */
  onScrolled?: (y: number) => void;
  ref?: Ref<ComponentRef<typeof ScrollView>>;
}

/** Lets what is scrolled away fade out under the clock of the phone. */
function UnderClock({ color }: { color: string }) {
  const { top } = useSafeAreaInsets();
  return <View aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height: top + 10, backgroundImage: `linear-gradient(to bottom, ${color} 0%, ${seeThrough(color, 0.94)} 72%, ${seeThrough(color, 0)} 100%)` }} />;
}

type Parts = Readonly<Record<string, Ground>>;

/** The part that is this far down below the start of the words, the cover before them. */
function partAt(down: number, parts: Parts): string | undefined {
  if (down < 0) return Object.keys(parts).find((part) => parts[part]!.top === -Infinity);
  return Object.keys(parts).filter((part) => parts[part]!.top >= 0 && parts[part]!.top <= down).sort((one, other) => parts[other]!.top - parts[one]!.top)[0];
}

/** A page: a way back or its title at the top, and what it has to say. */
export function Page({ title, children, tab = false, alone = false, bands = false, cover, colour, foot, onBack = goBack, signs, onScrolled, ref, ...scroll }: PageProps) {
  const insets = useSafeAreaInsets();
  const refreshControl = usePullToRefresh();
  const focused = useIsFocused();
  const tabBar = useTabBarRoom();
  const scrolled = useSharedValue(0);
  const [away, setAway] = useState(false);
  const colors = useColors();
  const page = colour ?? colors.page;
  const [parts, setParts] = useState<Parts>({});
  const [words, setWords] = useState(0);
  const [under, setUnder] = useState<string>();
  const ground = (under && parts[under]?.color) ?? page;
  const covered = cover !== undefined && !away;
  const light = covered || contrastRatio(ground, ON_PHOTO.ink) > 4.5;
  const top = tab && title ? null : (
    <View className="min-h-11 w-full max-w-120 flex-row items-center justify-between self-center px-2">
      {tab ? <View /> : <IconButton icon="back" label="回去" onPress={onBack} />}
      <View className="flex-row">{signs}</View>
    </View>
  );
  return (
    <Scrolled value={scrolled}>
      <Grounds value={setParts}>
        <OnPhoto value={colour !== undefined}>
          <TextClassContext value={colour ? "text-white" : undefined}>
            <View className="flex-1" style={{ backgroundColor: page }}>
              {focused && (cover || bands || colour) ? <StatusBar style={light ? "light" : "dark"} /> : null}
              <Animated.ScrollView
                ref={ref}
                className="flex-1"
                refreshControl={Platform.OS === "web" ? undefined : refreshControl}
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={({ nativeEvent: { contentOffset: { y } } }) => {
                  scrolled.set(y);
                  setUnder(partAt(y + insets.top - words, parts));
                  setAway(y > 320);
                  onScrolled?.(y);
                }}
                {...scroll}
                contentContainerStyle={[{ width: "100%", minHeight: "100%", flexGrow: 1, paddingTop: cover ? 0 : insets.top + 6 }, scroll.contentContainerStyle]}
              >
                {cover}
                {cover ? null : top}
                <View
                  onLayout={({ nativeEvent: { layout } }) => setWords(layout.y)}
                  className={bands ? "w-full grow" : "w-full max-w-120 grow self-center"}
                  style={{ paddingBottom: tab ? tabBar + 32 : 0 }}
                >
                  <View className={bands ? undefined : "px-gutter"}>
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
                {cover ? <View className="absolute inset-x-0" style={{ top: insets.top + 6 }}><OnPhoto value>{top}</OnPhoto></View> : null}
              </Animated.ScrollView>
              {covered ? null : <UnderClock color={ground} />}
              {foot ? (
                <View className="absolute inset-x-0 bottom-0 items-center px-gutter pt-12" style={{ pointerEvents: "box-none", paddingBottom: Math.max(insets.bottom, 18) + 8, backgroundImage: `linear-gradient(to bottom, ${seeThrough(page, 0)} 0%, ${page} 58%)` }}>
                  <View className="w-full max-w-110">{foot}</View>
                </View>
              ) : null}
            </View>
          </TextClassContext>
        </OnPhoto>
      </Grounds>
    </Scrolled>
  );
}
