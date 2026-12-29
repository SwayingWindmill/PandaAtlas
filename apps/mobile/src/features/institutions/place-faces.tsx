import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";

import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { LIFT, ON_PHOTO } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { CloseUp, Round } from "@/features/portraits/panda-photo";
import { useClosest } from "@/features/portraits/shot";
import { ageOf, hasFace } from "@/features/roster/roster";

import type { InstitutionDetail } from "./institutions";

type Resident = InstitutionDetail["residents"][number];

const LARGE = 2;
const FIRST = 8;
const GAP = 8;
const HEIGHT = 214;

const open = ({ slug }: Resident) => router.push({ pathname: "/pandas/[slug]", params: { slug } });
const ageThere = (panda: Resident, now: Date) => ageOf({ ...panda, home: null }, now) ?? "年龄没查到";

function Large({ panda, now, width }: { panda: Resident; now: Date; width: number }) {
  const shot = useClosest(panda);
  const age = ageThere(panda, now);
  return (
    <Pressable role="link" accessibilityLabel={`${panda.name}，${age}`} onPress={() => open(panda)} className="active:opacity-85" style={{ width, height: HEIGHT, borderRadius: 28, borderCurve: "continuous", boxShadow: LIFT.photo }}>
      <View className="flex-1 justify-end" style={{ borderRadius: 28, borderCurve: "continuous", overflow: "hidden", backgroundColor: shot?.ground ?? ON_PHOTO.ground }}>
        {shot ? <CloseUp shot={shot} width={width} height={HEIGHT} close={0.86} at={0.44} /> : null}
        <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: ON_PHOTO.foot }]} />
        <View className="px-4 pb-3">
          <Text variant="figure" role="none" numberOfLines={1} style={{ color: ON_PHOTO.ink }}>{panda.name}</Text>
          <Text variant="footnote" className="tabular-nums" style={{ color: ON_PHOTO.ink }}>{age}</Text>
        </View>
      </View>
    </Pressable>
  );
}

/** Two of them large, the others as small faces: at a base there are dozens. */
export function PlaceFaces({ pandas, now }: { pandas: readonly Resident[]; now: Date }) {
  const [all, setAll] = useState(false);
  const across = Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * GUTTER;
  const large = pandas.slice(0, LARGE).filter(hasFace);
  const others = pandas.slice(large.length);
  // One more row is not worth a press.
  const shown = all || others.length <= FIRST + 4 ? others : others.slice(0, FIRST);
  return (
    <>
      <View className="flex-row pt-5" style={{ gap: GAP }}>
        {large.map((panda) => <Large key={panda.id} panda={panda} now={now} width={(across - GAP * (large.length - 1)) / large.length} />)}
      </View>
      <View className="-mx-1.5 flex-row flex-wrap">
        {shown.map((panda) => {
          const age = ageThere(panda, now);
          return (
            <Pressable key={panda.id} role="link" accessibilityLabel={`${panda.name}，${age}`} onPress={() => open(panda)} className="items-center px-0.5 pt-5 active:opacity-70" style={{ width: "25%" }}>
              <Round panda={panda} size={74} />
              <Text numberOfLines={1} className="pt-2 font-strong">{panda.name}</Text>
              <Text variant="label" numberOfLines={1} className="text-soft tabular-nums">{age}</Text>
            </Pressable>
          );
        })}
      </View>
      {shown.length < others.length ? <View className="pt-3"><Words label={`看全部 ${pandas.length} 只`} onPress={() => setAll(true)} /></View> : null}
    </>
  );
}
