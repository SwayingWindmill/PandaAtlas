import { Image } from "expo-image";
import { type ReactNode, useState } from "react";
import { type DimensionValue, PixelRatio, Platform, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/text";
import { BLACK, LIFT, ON_PHOTO, PINK } from "@/design/colors";
import { useColors } from "@/lib/theme";

import { type Shot, type Shown, useClosest, useCover, useCredit } from "./shot";

/** Where the face mostly is, in a photo nobody has looked at yet. */
const USUAL = { top: "32%", left: "50%" } as const;
/** A photo is not drawn larger than this many dots of the screen for each of its own: it would only get blurred. */
const COARSEST = 2.7;

/** Stands for a panda that has no photo. */
function Letter({ name, size }: { name: string; size: number }) {
  const { ground, soft } = useColors();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: ground }]} className="items-center justify-center">
      <Text role="none" className="font-display" style={{ fontSize: size, lineHeight: size * 1.25, color: soft, opacity: 0.45 }}>{[...name][0]}</Text>
    </View>
  );
}

/** The cover photo of a panda, filling what it lies in. */
export function PandaPhoto({ panda, letter = 64 }: { panda: Shown; letter?: number }) {
  const shot = useCover(panda);
  const [gone, setGone] = useState(false);
  const { ground } = useColors();
  if (shot === null || gone) return <Letter name={panda.name} size={letter} />;
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: ground }]}>
      {shot ? (
        <Image
          source={shot.source}
          placeholder={shot.blur}
          placeholderContentFit="cover"
          recyclingKey={String(shot.source)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={shot.face ? { left: `${shot.face[0] * 100}%`, top: `${shot.face[1] * 100}%` } : USUAL}
          transition={220}
          onError={() => setGone(true)}
          accessible={false}
        />
      ) : null}
    </View>
  );
}

/** Lays a photo into a box so that the panda's face stands in it: `close` is how much of the shorter side it takes, `at` how far down its middle is. */
export function CloseUp({ shot, width, height, close, at = 0.5, onShown, onGone }: { shot: Shot; width: number; height: number; close: number; at?: number; onShown?: () => void; onGone?: () => void }) {
  const { source, blur, size, face } = shot;
  if (!size || !face) {
    return <Image source={source} placeholder={blur} placeholderContentFit="cover" recyclingKey={String(source)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={USUAL} transition={onShown ? 0 : 220} onDisplay={onShown} onError={onGone} accessible={false} />;
  }
  const [x, y, half] = face;
  const filling = Math.max(width / size.width, height / size.height);
  const scale = Math.max(filling, Math.min((close * Math.min(width, height)) / (2 * half * size.width), COARSEST / PixelRatio.get()));
  const [w, h] = [size.width * scale, size.height * scale];
  const within = (offset: number, room: number) => Math.min(0, Math.max(room, offset));
  return (
    <Image
      source={source}
      placeholder={blur}
      placeholderContentFit="cover"
      recyclingKey={String(source)}
      style={{ position: "absolute", width: w, height: h, left: within(width / 2 - x * w, width - w), top: within(height * at - y * h, height - h) }}
      contentFit="cover"
      transition={onShown ? 0 : 220}
      onDisplay={onShown}
      onError={onGone}
      accessible={false}
    />
  );
}

/** Before Android 10 a view cannot be blended with what lies below: black would stay black. */
export const GREY = Platform.OS !== "android" || Platform.Version >= 29;

/** A panda's face in a round window, with a pink ring around it where it is the one that counts. */
export function Round({ panda, size, ring = 0, close = 0.78, asleep = false, gone: died = false, secret = false }: {
  panda: Shown;
  size: number;
  ring?: number;
  close?: number;
  asleep?: boolean;
  /** It has died: its photo is grey. */
  gone?: boolean;
  /** Who it is has still to be guessed. */
  secret?: boolean;
}) {
  const shot = useClosest(panda);
  const [gone, setGone] = useState(false);
  const { ground } = useColors();
  const inner = size - 2 * ring;
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, padding: ring, backgroundImage: ring ? PINK.ring : undefined, boxShadow: size > 60 ? LIFT.photo : undefined }}>
      <View style={{ width: inner, height: inner, borderRadius: inner / 2, overflow: "hidden", backgroundColor: ground, opacity: asleep || (died && !GREY) ? 0.6 : 1, isolation: died && GREY ? "isolate" : undefined }}>
        {shot === null || gone ? secret ? <View style={StyleSheet.absoluteFill} className="items-center justify-center"><Text className="text-soft">照片没读出来</Text></View> : <Letter name={panda.name} size={inner * 0.42} /> : shot ? <CloseUp shot={shot} width={inner} height={inner} close={close} onGone={() => setGone(true)} /> : null}
        {/* iOS has no grey filter for a view, but it can take the colour out of what lies below. */}
        {died && GREY ? <View style={[StyleSheet.absoluteFill, { backgroundColor: BLACK, mixBlendMode: "saturation" }]} /> : null}
      </View>
    </View>
  );
}

/** Who took a photo that is shown large, on the photo itself. `who` is in it, where the page does not say so. */
export function PhotoCredit({ panda, cover = false, who }: { panda: Pick<Shown, "id" | "slug">; cover?: boolean; who?: string }) {
  const credit = useCredit(panda, cover);
  const told = [who && `照片里是${who}`, credit && `照片 ${credit}`].filter(Boolean).join("。");
  if (!told) return null;
  return <Text variant="label" numberOfLines={2} className="pt-1.5" style={{ color: ON_PHOTO.ink, opacity: 0.75 }}>{told}</Text>;
}

/** A photo in a frame of its own, darkened at its foot when words stand on it. */
export function PhotoFrame({ panda, width, ratio, radius = 28, words = false, children }: {
  panda: Shown;
  width?: DimensionValue;
  /** Width by height. */
  ratio: number;
  radius?: number;
  words?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={{ width: width ?? "100%", aspectRatio: ratio, borderRadius: radius, borderCurve: "continuous", boxShadow: LIFT.photo }}>
      <View className="flex-1 justify-end" style={{ borderRadius: radius, borderCurve: "continuous", overflow: "hidden" }}>
        <PandaPhoto panda={panda} />
        {words ? <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: ON_PHOTO.foot }]} /> : null}
        {children}
      </View>
    </View>
  );
}
