import { yearsOld, fullDate } from "@zhipanda/my-panda";
import { Image } from "expo-image";
import type { ComponentRef, RefObject } from "react";
import { StyleSheet, Text, View } from "react-native";

import { QrCode } from "@/components/qr-code";
import { contrastRatio, groundAt } from "@/design/ground";
import { HILL_INK } from "@/design/hill-light";
import { HILL_TYPE } from "@/design/hill-type";
import { type Spot, lightAt, toHex } from "@/design/sun";
import { PICTURES } from "@/features/hills/pictures";
import { shortPlace } from "@/features/hills/places";
import { Ridge } from "@/features/hills/ridge";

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

/** One panda on its hill in the light there now, made to be sent. */
export function SharePicture({ panda, spot, now, width, pictureRef }: { panda: Profile; spot: Spot; now: number; width: number; pictureRef: RefObject<ComponentRef<typeof View> | null> }) {
  const sky = toHex(lightAt(now, spot).sky);
  const { tones, ink } = groundAt(now, spot);
  const onSky = contrastRatio(sky, HILL_INK.light) >= contrastRatio(sky, HILL_INK.dark) - 1.5 ? HILL_INK.light : HILL_INK.dark;
  const picture = PICTURES[panda.slug];
  const photo = picture ? null : panda.photos[0];
  const letters = Math.max(2, [...panda.name].reduce((sum, letter) => sum + (letter.charCodeAt(0) < 256 ? 0.62 : 1), 0));
  const size = Math.min(width * 0.4, (width * 0.96) / (letters * 1.22));
  const tall = Math.min(width * 0.8, picture ? (width * 0.96) / picture.shape : 0);
  return (
    <View ref={pictureRef} collapsable={false} accessible accessibilityLabel={`${panda.name}的图`} style={{ width, height: width * 1.42, backgroundColor: sky, overflow: "hidden" }}>
      {photo ? <Image source={photo.url} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      {photo ? null : <Text style={[HILL_TYPE.title, styles.name, { top: width * 0.07, fontSize: size, lineHeight: size * 1.14, letterSpacing: -size * 0.03, color: onSky }]}>{panda.name}</Text>}
      {picture ? <Image source={picture.plain} style={[styles.panda, { height: tall, bottom: width * 0.24 }]} contentFit="contain" contentPosition="bottom" /> : null}
      <View style={[styles.hill, { height: width * 0.27, backgroundColor: tones[0] }]}>
        <Ridge edge="front" color={tones[0]} style={styles.edge} />
        <View style={styles.words}>
          <Text style={[HILL_TYPE.name, { color: ink }]}>{photo ? panda.name : "吱熊猫"}</Text>
          <Text style={[HILL_TYPE.body, { color: ink }]}>{lineOf(panda, now)}</Text>
          {photo?.credit ? <Text style={[HILL_TYPE.small, { color: ink }]}>{photo.credit}</Text> : null}
        </View>
        <QrCode value={profileUrl(panda.slug)} size={width * 0.21} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { position: "absolute", left: 0, right: 0, textAlign: "center" },
  panda: { position: "absolute", left: 0, right: 0 },
  hill: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  edge: { top: -39 },
  words: { flex: 1 },
});
