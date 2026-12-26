import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { type ReactNode, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";

import { HILL_INK } from "@/design/hill-light";
import { HILL_TYPE } from "@/design/hill-type";

import { birthdaysAt } from "./land";
import { clockLine } from "./places";
import { Press, PressWords } from "./press";
import type { HillScene, Outlook } from "./scene";
import { type Tour, type TourState, pandaOf } from "./tour";

export function useOutlook<T extends Outlook[keyof Outlook]>(scene: HillScene, select: (outlook: Outlook) => T): T {
  return useSyncExternalStore(scene.subscribe, () => select(scene.read()), () => select(scene.read()));
}

export function useSkyInk(scene: HillScene): string {
  return HILL_INK[useOutlook(scene, (outlook) => outlook.onSky)];
}

function words(tour: Tour, { stage, order }: TourState, group: Outlook["group"], minute: number, knownCount: number): { title: string | null; line: string | null } {
  const clock = (zone: string | null | undefined) => (zone ? clockLine(minute * 60_000, zone) : null);
  const home = tour.sitters[pandaOf(stage)]?.home;
  if (pandaOf(stage) >= 0) return { title: null, line: home ? `${home.name} ${clock(home.timeZone) ?? ""}`.trim() : null };
  if (stage.kind === "seek") return { title: `${tour.sitters[stage.panda]?.name}在哪？`, line: null };
  if (stage.kind === "pick") return { title: "挑一只，\n做你的熊猫", line: null };
  if (stage.kind !== "all" || stage.tool === "find") return { title: null, line: null };
  if (order === "known" && knownCount === 0) return { title: "还没认出谁", line: "去认脸，认出来的会坐到这里。" };
  return group ? { title: group.name, line: clock(group.timeZone) ?? `${group.who.length} 只` } : { title: null, line: null };
}

/** What stands on the sky: whose hill this is and what time it is there. */
export function Sky({ tour, state, knownCount, top, faded, plain, children }: {
  tour: Tour;
  state: TourState;
  knownCount: number;
  top: number;
  /** 0 to 1, as the story rises over it. */
  faded: number;
  /** Nothing is drawn below, so the panda's name is written here. */
  plain: boolean;
  children?: ReactNode;
}) {
  const ink = useSkyInk(tour.scene);
  const group = useOutlook(tour.scene, (outlook) => outlook.group);
  const minute = useOutlook(tour.scene, (outlook) => outlook.minute);
  const panda = tour.sitters[pandaOf(state.stage)];
  const { title, line } = words(tour, state, group, minute, knownCount);
  const home = state.stage.kind === "all" && state.order === "home" && title && group ? tour.sitters[group.who[0] ?? -1]?.home : null;
  const heading = title ? (
    <Text accessibilityRole="header" style={[HILL_TYPE.title, { color: ink }, state.stage.kind === "all" && styles.besideTools]}>
      {title}
    </Text>
  ) : null;
  return (
    <View style={[styles.sky, faded > 0.5 ? styles.gone : styles.open, { paddingTop: top + 20, opacity: 1 - faded }]}>
      {/* The large name behind the panda is a picture, so it is said here. */}
      {panda ? (
        <Text accessibilityRole="header" style={plain ? [HILL_TYPE.title, { color: ink }] : styles.said}>
          {panda.name}
        </Text>
      ) : null}
      {home?.venue ? (
        <Press role="link" label={home.name} style={styles.place} onPress={() => router.push({ pathname: "/institutions/[slug]", params: { slug: home.venue! } })}>
          {heading}
        </Press>
      ) : (
        heading
      )}
      {line ? <Text style={[panda ? HILL_TYPE.line : HILL_TYPE.body, styles.figures, { color: ink }]}>{line}</Text> : null}
      {state.stage.kind === "mine"
        ? birthdaysAt(tour.sitters, minute * 60_000).filter(({ index }) => index !== pandaOf(state.stage)).slice(0, 2).map(({ index, age }) => (
            <View key={index} style={styles.place}>
              <PressWords label={`今天${tour.sitters[index]!.name}满 ${age} 岁`} color={ink} onPress={() => tour.visit(index)} />
            </View>
          ))
        : null}
      {home?.stream ? (
        <View style={styles.place}>
          <PressWords role="link" label="看直播" color={ink} onPress={() => void WebBrowser.openBrowserAsync(home.stream!)} />
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 22, gap: 4 },
  open: { pointerEvents: "box-none" },
  gone: { pointerEvents: "none" },
  said: { position: "absolute", opacity: 0, width: 1, height: 1 },
  place: { alignSelf: "flex-start" },
  figures: { fontVariant: ["tabular-nums"] },
  besideTools: { paddingRight: 96 },
});
