import type { EarthPoint } from "@zhipanda/world-map";
import { type ReactElement, type Ref, useEffect, useImperativeHandle, useRef } from "react";
import { FlatList, Pressable, View } from "react-native";

import { Icon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { LIFT, ON_PHOTO, PINK } from "@/design/colors";
import { shortDay } from "@/features/engagement/seen";
import { PhotoFrame, Round } from "@/features/portraits/panda-photo";
import { useClosest } from "@/features/portraits/shot";
import { clockLine } from "@/features/roster/places";

import { type MapHome, farFrom } from "./homes";
import type { Move } from "./moves";

export const CARD = { width: 302, height: 184 } as const;
const STEP = CARD.width + 12;
/** A card counts as chosen once the row has stood still for this long. */
const REST = 110;

const white = { color: ON_PHOTO.ink };

export interface CardsHandle {
  show: (index: number, animated?: boolean) => void;
}

/** One card after the other. Whichever stands in the middle is the one the map shows. */
export function Cards<T>({ ref, label, items, keyOf, width, onRest, children }: {
  ref: Ref<CardsHandle>;
  label: string;
  items: readonly T[];
  keyOf: (item: T) => string;
  width: number;
  /** The row came to rest with this card in the middle. */
  onRest: (index: number) => void;
  children: (item: T, index: number) => ReactElement;
}) {
  const list = useRef<FlatList<T>>(null);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(rest.current), []);
  useImperativeHandle(ref, () => ({
    show: (index, animated = true) => list.current?.scrollToOffset({ offset: index * STEP, animated }),
  }));
  return (
    <FlatList
      ref={list}
      horizontal
      role="list"
      accessibilityLabel={label}
      data={items}
      keyExtractor={keyOf}
      renderItem={({ item, index }) => children(item, index)}
      getItemLayout={(_, index) => ({ index, length: STEP, offset: index * STEP })}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      showsHorizontalScrollIndicator={false}
      snapToInterval={STEP}
      decelerationRate="fast"
      scrollEventThrottle={32}
      onScroll={({ nativeEvent: { contentOffset } }) => {
        clearTimeout(rest.current);
        rest.current = setTimeout(() => onRest(Math.min(items.length - 1, Math.max(0, Math.round(contentOffset.x / STEP)))), REST);
      }}
      contentContainerStyle={{ paddingHorizontal: (width - STEP) / 2, paddingVertical: 4 }}
      style={{ flexGrow: 0 }}
    />
  );
}

/** A home on the photo of one who lives there. */
export function HomeCard({ home, now, you, onPress }: { home: MapHome; now: Date; you: EarthPoint | null; onPress: () => void }) {
  const { name, timeZone } = home.home;
  const face = home.pandas[0]!;
  const line = timeZone ? clockLine(now.getTime(), timeZone) : "";
  const much = you ? `离你 ${farFrom(you, home)}` : `${home.count} 只`;
  return (
    <Pressable role="link" accessibilityLabel={[name, `${home.count} 只熊猫`, you ? much : null, line].filter(Boolean).join("，")} onPress={onPress} style={{ width: STEP }} className="items-center active:opacity-90">
      <PhotoFrame panda={face} width={CARD.width} ratio={CARD.width / CARD.height} words>
        <View className="px-5 pb-3.5">
          <Text variant="title" role="none" numberOfLines={1} style={white}>{name}</Text>
          <View className="flex-row justify-between gap-3">
            <Text variant="footnote" numberOfLines={1} className="shrink tabular-nums" style={white}>{line}</Text>
            <Text variant="footnote" className="tabular-nums" style={white}>{much}</Text>
          </View>
        </View>
      </PhotoFrame>
    </Pressable>
  );
}

const SHOWN = 3;
export const namesOf = ({ pandas }: Pick<Move, "pandas">) => pandas.map(({ name }) => name).join("、");

/** Who moved, on what day, from where to where. */
export function MoveCard({ move, onPress }: { move: Move; onPress: () => void }) {
  const { pandas, from, to, on } = move;
  const ground = useClosest(pandas[0]!)?.ground ?? ON_PHOTO.ground;
  const way = from ? `从${from.name}搬到${to.name}` : `到了${to.name}`;
  return (
    <Pressable role="button" accessibilityLabel={`${namesOf(move)}，${shortDay(on)}，${way}`} onPress={onPress} style={{ width: STEP }} className="items-center active:opacity-90">
      <View className="justify-between px-5 pt-4.5 pb-4" style={{ ...CARD, borderRadius: 28, borderCurve: "continuous", backgroundColor: ground, boxShadow: LIFT.photo }}>
        <View className="flex-row items-start justify-between">
          <View className="flex-row">
            {pandas.slice(0, SHOWN).map((panda, index) => <View key={panda.id} style={{ marginLeft: index ? -14 : 0, zIndex: SHOWN - index }}><Round panda={panda} size={86} /></View>)}
          </View>
          <Text variant="figure" className="font-display tabular-nums" style={white}>{shortDay(on)}</Text>
        </View>
        <View>
          <Text variant="headline" role="none" numberOfLines={1} className="font-display" style={white}>{namesOf(move)}</Text>
          <View className="flex-row items-center gap-1.5">
            {from ? (
              <>
                <Text variant="footnote" numberOfLines={1} className="shrink" style={white}>{from.name}</Text>
                <Icon name="arrow" size={18} color={PINK.flat} />
              </>
            ) : null}
            <Text variant="footnote" numberOfLines={1} className="shrink" style={white}>{from ? to.name : `到了${to.name}`}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
