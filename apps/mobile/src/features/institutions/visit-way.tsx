import { type Ref, useState } from "react";
import { View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { Band, type PartRef, Title, Words } from "@/components/words";
import { DUSK, MAP, ON_PHOTO, PINK } from "@/design/colors";
import { showOnMap } from "@/lib/maps";

import type { Facility, Route } from "./institutions";

const BY: Record<NonNullable<Route["stops"][number]["by"]>, IconName> = { metro: "train", bus: "bus", walk: "pin" };
const DOT = 20;

function Stops({ route: { stops } }: { route: Route }) {
  return (
    <View role="list" className="pt-6">
      {stops.map(({ name, onward, by }, index) => {
        const last = index === stops.length - 1;
        return (
          <View key={name} role="listitem" className="flex-row gap-5">
            <View aria-hidden className="items-center" style={{ width: DOT }}>
              {last ? null : <View className="absolute" style={{ top: 15, bottom: -15, width: 6, backgroundColor: PINK.flat }} />}
              <View className="rounded-pill" style={{ marginTop: 5, width: DOT, height: DOT, borderWidth: 5.5, borderColor: ON_PHOTO.ink, backgroundColor: DUSK }} />
            </View>
            <View className={last ? "min-w-0 flex-1" : "min-w-0 flex-1 pb-6"}>
              <Text variant="headline" role="none" className="font-display">{name}</Text>
              {onward ? (
                <View className="flex-row items-center gap-2 pt-0.5">
                  {by ? <Icon name={BY[by]} size={22} color={ON_PHOTO.ink} /> : null}
                  <Text className="min-w-0 flex-1">{onward}</Text>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Taxi({ taxis }: { taxis: Facility["taxis"] }) {
  const [from, setFrom] = useState(taxis[0]!.from);
  const { yuan, minutes: [least, most] } = taxis.find((taxi) => taxi.from === from)!;
  return (
    <View className="mt-7 pt-6" style={{ borderTopWidth: 1.5, borderColor: MAP.track }}>
      <Text className="pb-2.5 font-strong">打车从哪里出发</Text>
      <TabsRow label="打车从哪里出发" value={from} options={taxis.map((taxi) => ({ value: taxi.from, label: taxi.from }))} onChange={setFrom} />
      <View accessible accessibilityLiveRegion="polite" className="flex-row flex-wrap items-baseline gap-x-3 pt-3">
        <Text variant="title" role="none" className="tabular-nums">{`约 ${yuan} 元`}</Text>
        <Text className="tabular-nums">{`${least} 到 ${most} 分钟`}</Text>
      </View>
    </View>
  );
}

export const hasWay = ({ routes, taxis, address, coordinates, tips }: Facility) => Boolean(routes.length || taxis.length || address || coordinates || tips.some(({ topic }) => topic === "getting_there"));

/** From the town to the gate. */
export function VisitWay({ facility, name, ref }: { facility: Facility; name: string; ref: Ref<PartRef> }) {
  const { routes, taxis, address, coordinates, tips } = facility;
  const [to, setTo] = useState(routes[0]?.to ?? "");
  const route = routes.find((one) => one.to === to);
  return (
    <Band ref={ref} dark style={{ backgroundColor: DUSK }}>
      <Title>怎么去</Title>
      {routes.length > 1 ? <View className="pt-4"><TabsRow label="去哪个门" value={to} options={routes.map((one) => ({ value: one.to, label: `到${one.to}` }))} onChange={setTo} /></View> : null}
      {route ? <Stops route={route} /> : tips.filter(({ topic }) => topic === "getting_there").map(({ text }) => <Text key={text} selectable className="pt-3">{text}</Text>)}
      {taxis.length > 0 ? <Taxi taxis={taxis} /> : null}
      {address ? <Text selectable className="pt-6">{address}</Text> : null}
      {coordinates ? <View className="pt-6"><Words main wide icon="pin" label="打开地图带我去" accessibilityLabel={`打开地图去${name}`} onPress={() => showOnMap(name, { lat: coordinates.latitude, lng: coordinates.longitude })} /></View> : null}
    </Band>
  );
}
