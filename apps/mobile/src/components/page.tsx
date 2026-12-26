import { type Href, router } from "expo-router";
import type { ComponentRef, ReactNode, Ref } from "react";
import { Platform, Pressable, ScrollView, type ScrollViewProps, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Band } from "@/components/band";
import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { useMyPanda } from "@/features/my-panda/store";
import { PandaPicture } from "@/features/portraits/panda-picture";
import { hasPicture } from "@/features/roster/roster";
import { usePullToRefresh } from "@/lib/pull-to-refresh";

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** A bare sign to press, with room around it for a finger. */
export function IconButton({ icon, label, color, href, onPress }: { icon: IconName; label: string; color?: string; href?: Href; onPress?: () => void }) {
  return (
    <Pressable role={href ? "link" : "button"} accessibilityLabel={label} onPress={href ? () => router.push(href) : onPress} className="size-11 items-center justify-center active:opacity-60">
      <Icon name={icon} color={color} />
    </Pressable>
  );
}

/** The fan's own panda sits at the foot of a page, and leads home. */
function Companion() {
  const insets = useSafeAreaInsets();
  const mine = useMyPanda()?.panda;
  return (
    <View className="flex-1 justify-end pt-14">
      <Band className="absolute inset-x-0 bottom-0" style={{ height: insets.bottom + 44 }} />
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
  /** Signs at the right of the top line. */
  signs?: ReactNode;
  /** What stands at the left of the top line of a tab. */
  line?: ReactNode;
  ref?: Ref<ComponentRef<typeof ScrollView>>;
}

/** Keeps what is scrolled away from under the clock of the phone. */
function UnderClock() {
  const { top } = useSafeAreaInsets();
  return <View className="absolute inset-x-0 top-0 bg-page" style={{ height: top }} />;
}

/** A page: a way back or a line at the top, its title, and what it has to say. */
export function Page({ title, children, tab = false, alone = false, signs, line, ref, ...scroll }: PageProps) {
  const insets = useSafeAreaInsets();
  const refreshControl = usePullToRefresh();
  return (
    <View className="flex-1 bg-page">
      <ScrollView
        ref={ref}
        className="flex-1"
        refreshControl={Platform.OS === "web" ? undefined : refreshControl}
        showsVerticalScrollIndicator={false}
        {...scroll}
        contentContainerStyle={[{ width: "100%", maxWidth: 480, minHeight: "100%", alignSelf: "center", paddingTop: insets.top + 6, flexGrow: 1, paddingBottom: tab ? 32 : 0 }, scroll.contentContainerStyle]}
      >
        {tab && title ? null : (
          <View className="min-h-11 flex-row items-center justify-between pr-2.5" style={{ paddingLeft: tab ? 22 : 8 }}>
            {tab ? <View className="min-w-0 flex-1">{line}</View> : <IconButton icon="back" label="回去" onPress={goBack} />}
            <View className="flex-row">{signs}</View>
          </View>
        )}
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
      </ScrollView>
      <UnderClock />
    </View>
  );
}
