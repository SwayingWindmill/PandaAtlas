import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { HILL_INK } from "@/design/hill-light";
import { HILL_TYPE } from "@/design/hill-type";

import { Press, PressWords } from "./press";
import { Ridge } from "./ridge";
import { useOutlook } from "./sky";
import type { Tour, TourState } from "./tour";

/** Height of the front hill without the phone's own inset. */
export const FRONT_HEIGHT = 66;

const ORDERS = [["home", "按住处"], ["year", "按年纪"], ["known", "认识的"]] as const;

/** The hill you stand on, with what can be done next. */
export function FrontHill({ tour, faces, state, mine, knownCount, bottom }: {
  tour: Tour;
  /** Whether faces can be shown to learn. */
  faces: boolean;
  state: TourState; mine: number; knownCount: number; bottom: number }) {
  const ground = useOutlook(tour.scene, (outlook) => outlook.front);
  const ink = HILL_INK[useOutlook(tour.scene, (outlook) => outlook.onFront)];
  const { stage } = state;
  if (stage.kind === "pick") return null;

  const main = (label: string, onPress: () => void) => <PressWords label={label} color={ground} fill={ink} onPress={onPress} />;
  const place = (label: string, on: boolean, onPress: () => void) => (
    <Press key={label} role="tab" label={label} selected={on} onPress={onPress}>
      <Text style={[HILL_TYPE.action, { color: ink, opacity: on ? 1 : 0.62 }]}>{label}</Text>
    </Press>
  );
  const places = (
    <>
      {place("我的", stage.kind === "mine", tour.goMine)}
      {place("大家", stage.kind === "all", () => tour.goAll())}
      {faces && place("认脸", stage.kind === "seek", () => tour.look(0))}
    </>
  );

  function bar(): ReactNode {
    switch (stage.kind) {
      case "one": {
        const { panda } = stage;
        return (
          <>
            <PressWords label={stage.from === "pick" ? "再看看" : "回去"} color={ink} onPress={tour.back} />
            {panda === mine ? (
              <PressWords label="这是你的熊猫" color={ink} onPress={() => tour.scene.hop(panda, 34)} />
            ) : (
              main(stage.from === "pick" ? "就是它" : "选它做我的", () => tour.choose(panda))
            )}
          </>
        );
      }
      case "look":
        return <View style={styles.only}>{main("记住了", tour.hide)}</View>;
      case "found":
        return (
          <>
            <PressWords label={`认识 ${knownCount} 只了`} color={ink} onPress={() => tour.goAll("known")} />
            {main("再来一只", () => tour.look(stage.round + 1))}
          </>
        );
      case "all":
        return stage.tool === "order" ? ORDERS.map(([order, label]) => place(label, state.order === order, () => tour.goAll(order))) : places;
      default:
        return places;
    }
  }

  return (
    <View style={[styles.front, { backgroundColor: ground, paddingBottom: bottom + 14 }]}>
      <Ridge edge="front" color={ground} style={styles.edge} />
      <View style={styles.bar}>{bar()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  front: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 22 },
  edge: { top: -39 },
  bar: { height: FRONT_HEIGHT - 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, width: "100%", maxWidth: 480, alignSelf: "center" },
  only: { flex: 1, alignItems: "center" },
});
