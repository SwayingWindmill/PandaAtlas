import { isDark } from "@zhipanda/my-panda";
import type { EarthPoint } from "@zhipanda/world-map";
import { View } from "react-native";

import { MAP } from "@/design/colors";

import { type Stage, onScreen, placeOf, spotOf } from "./camera";
import { namesOf } from "./cards";
import { Ground } from "./ground";
import type { MapHome } from "./homes";
import { MapMark, type MarkLook } from "./map-mark";
import { FACE, type Group, SECOND, groupPlaces, labelOf, spread } from "./marks";
import type { Move } from "./moves";
import type { MapCamera } from "./use-camera";
import { useDrag } from "./use-drag";
import { Ways, You } from "./ways";

const NOWHERE = { x: 0, y: 0 };
const radiusOf = (faces: number) => FACE / 2 + (faces > 1 ? SECOND / 2 : 0);

interface PandaMapProps {
  camera: MapCamera;
  stage: Stage;
  now: Date;
  you: EarthPoint | null;
  /** The fan pulls it somewhere else. */
  onPull: () => void;
  /** Their homes, or the ways they moved. */
  shown: { kind: "homes"; homes: readonly MapHome[]; chosen: string | null; onPress: (group: Group<MapHome>) => void }
    | { kind: "moves"; moves: readonly Move[]; chosen: number; onPress: (index: number) => void };
}

/** The earth with their faces on it, to be pulled around. */
export function PandaMap({ camera, stage, now, you, onPull, shown }: PandaMapProps) {
  const { view, goal, length } = camera;
  const drag = useDrag(camera, stage, onPull);
  const looks: { key: string; look: Omit<MarkLook, "offset">; onPress: () => void }[] = shown.kind === "homes"
    ? groupPlaces(shown.homes, shown.chosen, goal).map((group) => {
        const [first] = group.places;
        const count = group.places.reduce((sum, place) => sum + place.count, 0);
        const several = group.places.length > 1;
        return {
          key: group.key,
          onPress: () => shown.onPress(group),
          look: {
            x: group.x, y: group.y, count, chosen: group.chosen, label: labelOf(group), dark: isDark(now, placeOf(group)),
            pandas: group.places.slice(0, 2).map(({ pandas }) => pandas[0]!),
            said: several ? `${labelOf(group)}，${count} 只熊猫，放大看` : `${first!.home.name}，${count} 只熊猫`,
          },
        };
      })
    : shown.moves.map((move, index) => ({
        key: move.key,
        onPress: () => shown.onPress(index),
        look: { x: move.to.x, y: move.to.y, count: 1, chosen: index === shown.chosen, label: null, dark: isDark(now, placeOf(move.to)), pandas: move.pandas.slice(0, 2), said: `${namesOf(move)}，搬到了${move.to.name}` },
      }));
  const offsets = spread(looks.map(({ key, look }) => ({ key, x: look.x, y: look.y, chosen: look.chosen, radius: radiusOf(look.pandas.length) })), goal, stage);
  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden", backgroundColor: MAP.sea, userSelect: "none" }} {...drag}>
      <Ground view={view} stage={stage} now={now} />
      {shown.kind === "moves" ? <Ways moves={shown.moves} chosen={shown.chosen} goal={goal} view={view} stage={stage} /> : null}
      {looks.map(({ key, look, onPress }) => {
        const offset = offsets.get(key) ?? NOWHERE;
        const down = onScreen(look, goal, stage).y + offset.y;
        return <MapMark key={key} mark={{ ...look, offset }} view={view} stage={stage} length={length} reachable={look.chosen || (down >= stage.top && down <= stage.bottom)} onPress={onPress} />;
      })}
      {you ? <You at={spotOf(you)} view={view} stage={stage} /> : null}
      <View aria-hidden pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, height: stage.top + 74, backgroundImage: MAP.head }} />
      <View aria-hidden pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: stage.height - stage.bottom + 48, backgroundImage: MAP.foot }} />
    </View>
  );
}
