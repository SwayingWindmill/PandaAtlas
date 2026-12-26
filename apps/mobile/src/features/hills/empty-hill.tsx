import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { groundAt } from "@/design/ground";
import { HILL_INK } from "@/design/hill-light";
import { HILL_TYPE } from "@/design/hill-type";
import { CHENGDU } from "@/design/sun";
import { useNow } from "@/features/my-panda/store";

import { FRONT_HEIGHT } from "./front-hill";
import { PressWords } from "./press";
import { Ridge } from "./ridge";

/** The sky over Chengdu and an empty hill, before anyone sits on it. */
function EmptyHill({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { tones, ink } = groundAt(useNow().getTime(), CHENGDU);
  return (
    <View style={[StyleSheet.absoluteFill, styles.sky, { backgroundColor: tones[0] }]}>
      <StatusBar style={ink === HILL_INK.light ? "light" : "dark"} />
      {children}
      <View style={[styles.hill, { height: FRONT_HEIGHT + insets.bottom, backgroundColor: tones[1] }]}>
        <Ridge edge="front" color={tones[1]} style={styles.edge} />
      </View>
    </View>
  );
}

export function Waiting() {
  const { ink } = groundAt(useNow().getTime(), CHENGDU);
  return (
    <EmptyHill>
      <Text style={[HILL_TYPE.action, { color: ink }]}>熊猫正在坐好</Text>
    </EmptyHill>
  );
}

export function NobodyCame({ onRetry }: { onRetry: () => void }) {
  const { tones, ink } = groundAt(useNow().getTime(), CHENGDU);
  return (
    <EmptyHill>
      <Text style={[HILL_TYPE.story, { color: ink }]}>熊猫们暂时没来。</Text>
      <Text style={[HILL_TYPE.body, styles.why, { color: ink }]}>可能是网络不好。</Text>
      <PressWords label="再叫一次" color={tones[0]} fill={ink} onPress={onRetry} />
    </EmptyHill>
  );
}

const styles = StyleSheet.create({
  sky: { alignItems: "center", justifyContent: "center" },
  hill: { position: "absolute", left: 0, right: 0, bottom: 0 },
  edge: { top: -39 },
  why: { paddingTop: 4, paddingBottom: 20 },
});
