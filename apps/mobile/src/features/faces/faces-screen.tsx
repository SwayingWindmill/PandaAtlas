import { useQuery } from "@tanstack/react-query";
import { canBeAsked } from "@zhipanda/my-panda/questions";
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadFailed } from "@/components/load-failed";
import { useTabBarRoom } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ASK, BLACK, ON_PHOTO } from "@/design/colors";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { rosterQueryOptions } from "@/features/roster/roster";

import { FaceWall } from "./face-wall";
import { useFaceMemory } from "./known";

const WHITE = { color: ON_PHOTO.ink } as const;

/** Whose faces a fan knows, and whose are still in the dark. The questions are at /guess. */
export function FacesScreen() {
  const insets = useSafeAreaInsets();
  const room = useTabBarRoom();
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
  const focused = useIsFocused();
  const latest = useFaceMemory();
  // Whoever was found while the game lay over the wall lights up once the fan is back.
  const [memory, setMemory] = useState(latest);
  if (focused && memory !== latest) setMemory(latest);
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const pandas = roster?.filter(canBeAsked);
  const known = [...(memory?.known ?? [])].reverse().flatMap((id) => pandas?.find((panda) => panda.id === id) ?? []);
  const ready = memory !== null && pandas !== undefined && pandas.length > 0;
  return (
    <View className="flex-1" style={{ backgroundColor: BLACK }}>
      {focused ? <StatusBar style="light" /> : null}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ width, alignSelf: "center", paddingTop: insets.top + 22, paddingBottom: room + 110 }}>
        <View className="px-gutter pb-5">
          <Text variant="poster" accessibilityRole="header" accessibilityLabel={ready ? `认识 ${known.length} 只，一共 ${pandas.length} 只` : "认脸"} numberOfLines={1} adjustsFontSizeToFit style={WHITE}>
            {ready ? <>{`认识 ${known.length} `}<Text role="none" variant="poster" style={{ color: ASK.unknown }}>{`/ ${pandas.length}`}</Text></> : "认脸"}
          </Text>
          {ready ? <Text style={WHITE}>{known.length === pandas.length ? "一只不落，全认识了" : "还没认识的，只看得见眼圈"}</Text> : null}
        </View>
        {ready ? <FaceWall known={known} unknown={pandas.filter((panda) => !known.includes(panda))} width={width} /> : (
          <View className="px-gutter">{isError || pandas?.length === 0 ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline" style={WHITE}>熊猫正在过来</Text>}</View>
        )}
      </ScrollView>
      {ready ? (
        <View className="pointer-events-box-none absolute inset-x-0 bottom-0 items-center px-gutter pt-16" style={{ paddingBottom: room + 16, backgroundImage: ASK.foot }}>
          <View className="w-full max-w-110"><Words main wide label="来五题" onPress={() => router.push("/guess")} /></View>
        </View>
      ) : null}
    </View>
  );
}
