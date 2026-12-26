import { fullDate, yearsOld } from "@zhipanda/my-panda";
import { Image } from "expo-image";
import type { ComponentRef, RefObject } from "react";
import { StyleSheet, View } from "react-native";

import { QrCode } from "@/components/qr-code";
import { Scene } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { PALETTE } from "@/design/colors";
import { nameSize } from "@/features/portraits/hero";
import { PandaPicture } from "@/features/portraits/panda-picture";
import { shortPlace } from "@/features/roster/places";
import { hasPicture } from "@/features/roster/roster";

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

/** One panda under its name, made to be sent. */
export function SharePicture({ panda, night, now, width, pictureRef }: { panda: Profile; night: boolean; now: number; width: number; pictureRef: RefObject<ComponentRef<typeof View> | null> }) {
  const colors = PALETTE[night ? "dark" : "light"];
  const { page, ground, ink, name } = colors;
  const drawn = hasPicture(panda);
  const photo = drawn ? null : panda.photos[0];
  const size = nameSize(panda.name, width, width * 0.4);
  return (
    <View ref={pictureRef} collapsable={false} accessible accessibilityLabel={`${panda.name}的图`} style={{ width, height: width * 1.42, backgroundColor: page, overflow: "hidden" }}>
      {photo ? (
        <Image source={photo.url} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <>
        <Scene floor={width * 0.38} colors={colors} />
        <Text role="none" className="absolute inset-x-0 text-center font-display" style={{ top: width * 0.05, fontSize: size, lineHeight: size * 1.14, color: name }}>{panda.name}</Text>
        </>
      )}
      <View className="absolute inset-x-0 bottom-0 flex-row items-end justify-between px-4 pb-4" style={{ height: width * 0.38, backgroundColor: photo ? ground : undefined }}>
        <View className="min-w-0 flex-1 pr-3">
          <Text variant="headline" style={{ color: ink }}>{photo ? panda.name : "吱熊猫"}</Text>
          <Text variant="footnote" style={{ color: ink }}>{lineOf(panda, now)}</Text>
          {drawn ? <Text variant="label" style={{ color: ink }}>电脑照着照片画的</Text> : null}
          {photo?.credit ? <Text variant="label" style={{ color: ink }}>{photo.credit}</Text> : null}
        </View>
        <QrCode value={profileUrl(panda.slug)} size={width * 0.2} />
      </View>
      {drawn ? (
        <View className="absolute inset-x-0 items-center" style={{ bottom: width * 0.29 }}>
          <PandaPicture slug={panda.slug} height={width * 0.76} large />
        </View>
      ) : null}
    </View>
  );
}
