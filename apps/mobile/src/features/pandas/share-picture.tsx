import { fullDate, yearsOld } from "@zhipanda/my-panda";
import type { ComponentRef, RefObject } from "react";
import { StyleSheet, View } from "react-native";

import { QrCode } from "@/components/qr-code";
import { Text } from "@/components/ui/text";
import { ON_PHOTO, seeThrough } from "@/design/colors";
import { NamedHero, nameSize } from "@/features/portraits/cover";
import { HEROES, HERO_SIZE } from "@/features/portraits/heroes";
import { CloseUp } from "@/features/portraits/panda-photo";
import { useCover, useCredit } from "@/features/portraits/shot";
import { shortPlace } from "@/features/roster/places";

import type { Profile } from "./profile";
import { profileUrl } from "./share-card";

function lineOf(panda: Profile, now: number): string {
  const born = panda.birthDoubt ? null : fullDate(panda.birthDate);
  if (panda.status === "deceased") return "我们记得它";
  if (panda.status !== "alive") return "";
  const age = born ? yearsOld(born, now) : 0;
  const home = panda.home && !panda.home.doubt ? shortPlace(panda.home.name) : null;
  return [age > 0 ? `${age} 岁` : null, home ? `住在${home}` : null].filter(Boolean).join("，");
}

const FOOT = 0.4;
const white = { color: ON_PHOTO.ink } as const;

/** One panda with its name, made to be sent. */
export function SharePicture({ panda, now, width, pictureRef }: { panda: Profile; now: number; width: number; pictureRef: RefObject<ComponentRef<typeof View> | null> }) {
  const hero = HEROES[panda.slug];
  const cover = useCover(panda);
  const credit = useCredit(panda, !hero);
  const ground = hero?.ground ?? cover?.ground ?? ON_PHOTO.ground;
  const height = width * 1.5;
  const size = nameSize(panda.name, width * 0.9, width * 0.24);
  const line = lineOf(panda, now);
  return (
    <View ref={pictureRef} collapsable={false} accessible accessibilityLabel={`${panda.name}的图`} style={{ width, height, backgroundColor: ground, overflow: "hidden" }}>
      {hero ? (
        <View style={{ position: "absolute", top: -(width * HERO_SIZE.height) / HERO_SIZE.width * 0.1 }}><NamedHero hero={hero} name={panda.name} width={width} /></View>
      ) : (
        <View style={{ height: height * 0.78, overflow: "hidden" }}>
          {cover ? <CloseUp shot={cover} width={width} height={height * 0.78} close={0.62} at={0.42} /> : null}
          <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: `linear-gradient(to bottom, ${seeThrough(ground, 0)} 56%, ${seeThrough(ground, 0.8)} 84%, ${ground} 100%)` }]} />
        </View>
      )}
      <View className="absolute inset-x-0 bottom-0 flex-row items-end justify-between px-5 pb-5" style={{ height: width * FOOT }}>
        <View className="min-w-0 flex-1 pr-3">
          {hero ? null : <Text role="none" numberOfLines={1} className="font-display" style={[white, { fontSize: size, lineHeight: size * 1.2 }]}>{panda.name}</Text>}
          {line ? <Text className="font-strong" style={white}>{line}</Text> : null}
          <Text variant="label" numberOfLines={2} style={[white, { opacity: 0.75 }]}>{["吱熊猫", credit ? `照片 ${credit}` : null].filter(Boolean).join("，")}</Text>
        </View>
        <QrCode value={profileUrl(panda.slug)} size={width * 0.19} />
      </View>
    </View>
  );
}
