import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ON_PHOTO, PINK } from "@/design/colors";

import { breadth } from "./cover";
import { PhotoFrame } from "./panda-photo";

export interface OnWall {
  id: string;
  slug: string;
  name: string;
  detail?: string | null;
}

/** So many of a long list at once; the others for who asks. */
const FIRST = 12;

const RATIO = 0.8;
/** With two across, high and low photos take turns: a block is one of each, in both columns. */
const HIGH = 0.74;
const LOW = 0.92;
/** Between two photos. */
const GAP = 8;

type Across = 2 | 3;
/** How many pandas make a block, the least of a wall that is drawn or not. */
const blockOf = (across: Across) => (across === 2 ? 4 : 3);

function blockHeight(wide: number, across: Across): number {
  const width = wide / across - GAP;
  return across === 2 ? width / HIGH + width / LOW + 2 * GAP : width / RATIO + GAP;
}

/** About a screen: how far a page is scrolled down is counted in these. */
const STEP = 800;
export const stepsDown = (y: number) => Math.max(0, Math.floor(y / STEP));
/** What is drawn of a long page: from a screen before what is seen to one or two after it. */
const drawn = (steps: number) => ({ top: (steps - 1) * STEP, bottom: (steps + 3) * STEP });

/** A part of a long page that is only drawn while it is near: hundreds of photos do not fit in the memory of a phone. */
export function Near({ steps, tall, children }: {
  /** How far the page is scrolled down, by `stepsDown`. */
  steps: number;
  /** About how high it is, until it was drawn once. */
  tall: number;
  children: ReactNode;
}) {
  const [box, setBox] = useState<{ y: number; height: number } | null>(null);
  const near = box !== null && box.y < drawn(steps).bottom && box.y + box.height > drawn(steps).top;
  return (
    <View onLayout={({ nativeEvent: { layout } }) => setBox({ y: layout.y, height: layout.height })} style={near ? undefined : { height: box?.height ?? tall }}>
      {near ? children : null}
    </View>
  );
}

/** About how high the wall of a few pandas is. */
export const wallHeight = (count: number, across: Across, wide: number) => Math.ceil(Math.min(count, FIRST) / blockOf(across)) * blockHeight(wide, across);

function Tile({ panda, across, ratio, chosen, onChoose }: { panda: OnWall; across: Across; ratio: number; chosen?: boolean; onChoose?: (id: string) => void }) {
  const { id, slug, name, detail } = panda;
  const large = across === 2;
  // A cub without a name yet is called after its mother and its year, which has to fit too.
  const long = breadth(name) > 9;
  const size = long ? (large ? 19 : 14) : large ? 25 : 18;
  return (
    <Pressable
      role={chosen === undefined ? "link" : "checkbox"}
      aria-checked={chosen}
      accessibilityLabel={detail ? `${name}，${detail}` : name}
      onPress={() => (onChoose ? onChoose(id) : router.push({ pathname: "/pandas/[slug]", params: { slug } }))}
      className="p-1 active:opacity-80"
    >
      <PhotoFrame panda={panda} ratio={ratio} radius={large ? 28 : 22} words>
        <View className={large ? "px-4 pb-3.5" : "px-3 pb-2.5"}>
          <Text role="none" className="font-display" numberOfLines={long && !large ? 3 : 2} style={{ color: ON_PHOTO.ink, fontSize: size, lineHeight: Math.round(size * 1.3) }}>{name}</Text>
          {detail ? <Text variant="label" numberOfLines={1} style={{ color: ON_PHOTO.ink, opacity: 0.9 }}>{detail}</Text> : null}
          {chosen ? <Text variant="label" className="font-strong" style={{ color: PINK.flat }}>见到了</Text> : null}
        </View>
        {chosen ? <View aria-hidden className="absolute inset-0 border-4 border-pink" style={{ borderRadius: 22, borderCurve: "continuous" }} /> : null}
      </PhotoFrame>
    </Pressable>
  );
}

/** Pandas on their own photos, with the name written on each. */
export function PhotoWall({ pandas, across = 2, steps, onMore, chosen, onChoose }: {
  pandas: readonly OnWall[];
  across?: Across;
  /** For a wall that is the page: how far it is scrolled down, by `stepsDown`. All pandas are on it, but only the rows near are drawn. */
  steps?: number;
  /** Where all of them are, if not here. */
  onMore?: () => void;
  /** Where some of them are picked out instead of looked up: the ones that are. */
  chosen?: ReadonlySet<string>;
  onChoose?: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  const [wide, setWide] = useState(0);
  const whole = steps !== undefined;
  const block = blockHeight(wide, across);
  const blocks = Math.ceil(pandas.length / blockOf(across));
  const from = whole && wide > 0 ? Math.min(blocks, Math.max(0, Math.floor(drawn(steps).top / block))) : 0;
  const to = whole && wide > 0 ? Math.min(blocks, Math.ceil(drawn(steps).bottom / block)) : FIRST / blockOf(across);
  // One more row is not worth a press.
  const shown = whole ? pandas.slice(from * blockOf(across), to * blockOf(across)) : all || pandas.length <= FIRST + across ? pandas : pandas.slice(0, FIRST);
  return (
    <View>
      <View
        className="-mx-1 flex-row"
        onLayout={whole ? ({ nativeEvent: { layout } }) => setWide(layout.width) : undefined}
        style={whole && wide > 0 ? { paddingTop: from * block, paddingBottom: (blocks - to) * block } : undefined}
      >
        {Array.from({ length: across }, (_, column) => (
          <View key={column} style={{ width: `${100 / across}%` }}>
            {shown
              .filter((_panda, index) => index % across === column)
              .map((panda, row) => (
                <Tile key={panda.id} panda={panda} across={across} ratio={across === 3 ? RATIO : (row + column) % 2 === 0 ? HIGH : LOW} chosen={chosen?.has(panda.id)} onChoose={onChoose} />
              ))}
          </View>
        ))}
      </View>
      {!whole && shown.length < pandas.length ? <Words label={`看全部 ${pandas.length} 只`} onPress={onMore ?? (() => setAll(true))} /> : null}
    </View>
  );
}
