import { Image } from "expo-image";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Platform, Pressable, ScrollView, type ScrollViewProps, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Words } from "@/components/words";
import { Text } from "@/components/ui/text";
import { PICTURES } from "@/features/hills/pictures";
import { Ridge } from "@/features/hills/ridge";
import { useMyPanda } from "@/features/my-panda/store";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { usePageColors } from "@/lib/theme";

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** The fan's own panda sits at the foot of every page, and leads home. */
function Companion() {
  const insets = useSafeAreaInsets();
  const { pressed } = usePageColors();
  const mine = useMyPanda()?.panda;
  const picture = mine ? PICTURES[mine.slug] : undefined;
  return (
    <View className="flex-1 justify-end pt-14">
      {mine && picture ? (
        <Pressable role="link" accessibilityLabel={`回到${mine.name}那里`} onPress={() => router.dismissTo("/")} className="self-end active:opacity-80" style={{ marginRight: 26, marginBottom: 8 }}>
          <Image source={picture.plain} style={{ height: 150 * picture.tall, aspectRatio: picture.shape }} contentFit="contain" contentPosition="bottom" accessible={false} />
        </Pressable>
      ) : null}
      <View style={{ height: insets.bottom + 26, backgroundColor: pressed }}>
        <Ridge edge="rise" color={pressed} style={{ top: -43 }} />
      </View>
    </View>
  );
}

/** A page on the hill: the way back, its title, and what it has to say. */
export function Page({ title, children, ...scroll }: {
  title: string;
  children?: ReactNode;
} & Omit<ScrollViewProps, "children">) {
  const insets = useSafeAreaInsets();
  const refreshControl = usePullToRefresh();
  return (
    <ScrollView
      className="flex-1 bg-background"
      refreshControl={Platform.OS === "web" ? undefined : refreshControl}
      showsVerticalScrollIndicator={false}
      {...scroll}
      contentContainerStyle={[{ width: "100%", maxWidth: 480, minHeight: "100%", alignSelf: "center", paddingTop: insets.top + 10, flexGrow: 1 }, scroll.contentContainerStyle]}
    >
      <View className="px-gutter">
        <Words label="回去" onPress={goBack} />
        <Text variant="display" className="pt-3 pb-7">
          {title}
        </Text>
        {children}
      </View>
      <Companion />
    </ScrollView>
  );
}
