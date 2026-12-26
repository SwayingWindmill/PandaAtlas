import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { cn } from "@/lib/utils";

import { PhotoFrame } from "./panda-photo";

export interface OnWall {
  id: string;
  slug: string;
  name: string;
  detail?: string | null;
}

/** So many of a long list at once; the others for who asks. */
const FIRST = 12;

const RATIO = { 2: 0.86, 3: 0.8 } as const;
/** Between two photos. */
const GAP = 8;

const rowHeight = (wide: number, across: 2 | 3) => (wide / across - GAP) / RATIO[across] + GAP;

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
export const wallHeight = (count: number, across: 2 | 3, wide: number) => Math.ceil(Math.min(count, FIRST) / across) * rowHeight(wide, across);

/** Pandas on their own photos, with the name written on each. */
export function PhotoWall({ pandas, across = 2, steps, onMore, chosen, onChoose }: {
  pandas: readonly OnWall[];
  across?: 2 | 3;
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
  const row = rowHeight(wide, across);
  const rows = Math.ceil(pandas.length / across);
  const from = whole && wide > 0 ? Math.min(rows, Math.max(0, Math.floor(drawn(steps).top / row))) : 0;
  const to = whole && wide > 0 ? Math.min(rows, Math.ceil(drawn(steps).bottom / row)) : FIRST / across;
  // One more row is not worth a press.
  const shown = whole ? pandas.slice(from * across, to * across) : all || pandas.length <= FIRST + across ? pandas : pandas.slice(0, FIRST);
  return (
    <View>
      <View
        className="-mx-1 flex-row flex-wrap"
        onLayout={whole ? ({ nativeEvent: { layout } }) => setWide(layout.width) : undefined}
        style={whole && wide > 0 ? { paddingTop: from * row, paddingBottom: (rows - to) * row } : undefined}
      >
        {shown.map(({ id, slug, name, detail }) => (
          <Pressable
            key={id}
            role={chosen ? "checkbox" : "link"}
            aria-checked={chosen?.has(id)}
            accessibilityLabel={detail ? `${name}，${detail}` : name}
            onPress={() => (onChoose ? onChoose(id) : router.push({ pathname: "/pandas/[slug]", params: { slug } }))}
            className="p-1 active:opacity-80"
            style={{ width: `${100 / across}%` }}
          >
            <PhotoFrame id={id} name={name} ratio={RATIO[across]} radius={across === 2 ? 20 : 16} words>
              <View className={cn(across === 2 ? "px-3.5 pb-3" : "px-2.5 pb-2", chosen?.has(id) && "bg-ink pt-2")}>
                <Text variant={across === 2 ? "headline" : "footnote"} role="none" className={cn("font-strong", chosen?.has(id) && "text-page")} numberOfLines={chosen ? 2 : 1} style={chosen?.has(id) ? undefined : { color: ON_PHOTO.ink }}>{name}</Text>
                {chosen?.has(id) ? <Text variant="label" className="text-page">见到了</Text> : null}
                {detail ? <Text variant="label" numberOfLines={1} style={{ color: ON_PHOTO.ink, opacity: 0.86 }}>{detail}</Text> : null}
              </View>
              {chosen?.has(id) ? <View aria-hidden className="absolute inset-0 border-4 border-ink" style={{ borderRadius: 16, borderCurve: "continuous" }} /> : null}
            </PhotoFrame>
          </Pressable>
        ))}
      </View>
      {!whole && shown.length < pandas.length ? <Words label={`看全部 ${pandas.length} 只`} onPress={onMore ?? (() => setAll(true))} /> : null}
    </View>
  );
}
