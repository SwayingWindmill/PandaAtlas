import { skipToken, useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { type ReactNode, useState } from "react";
import { type DimensionValue, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/text";
import { ON_PHOTO } from "@/design/colors";
import { coverCreditQueryKey, pandaCoverQueryOptions } from "@/lib/covers";
import { useColors } from "@/lib/theme";

import { BLURS } from "./blurs";

/** Faces mostly lie a little above the middle of a photo. */
const FACE = { top: "32%", left: "50%" } as const;

/** What stands for a photo while it is on its way. */
function blurOf(url: string) {
  const thumbhash = BLURS[url.slice(url.lastIndexOf("/") + 1).slice(0, 10)];
  return thumbhash ? { thumbhash } : undefined;
}

/** A real photo of a panda, filling what it lies in. Without one, the first letter of its name stands there. */
export function PandaPhoto({ id, name, letter = 64 }: { id: string; name: string; letter?: number }) {
  const { data: url, isError } = useQuery(pandaCoverQueryOptions(id));
  const [gone, setGone] = useState(false);
  const { ground, soft } = useColors();
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: ground }]} className="items-center justify-center">
      {url && !gone ? (
        <Image source={url} placeholder={blurOf(url)} placeholderContentFit="cover" recyclingKey={url} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={FACE} transition={220} onError={() => setGone(true)} accessible={false} />
      ) : url === null || gone || isError ? (
        <Text role="none" className="font-display" style={{ fontSize: letter, lineHeight: letter * 1.25, color: soft, opacity: 0.45 }}>{[...name][0]}</Text>
      ) : null}
    </View>
  );
}

/** Who took the photo of a panda that is shown large, on the photo itself. */
export function PhotoCredit({ id }: { id: string }) {
  const { data: credit } = useQuery<string | null>({ queryKey: coverCreditQueryKey(id), queryFn: skipToken });
  if (!credit) return null;
  return <Text variant="label" numberOfLines={1} className="pt-1.5" style={{ color: ON_PHOTO.ink, opacity: 0.8 }}>{`照片 ${credit}`}</Text>;
}

/** A photo in a frame of its own, darkened at its foot when words stand on it. */
export function PhotoFrame({ id, name, width, ratio, radius = 20, words = false, children }: {
  id: string;
  name: string;
  width?: DimensionValue;
  /** Width by height. */
  ratio: number;
  radius?: number;
  words?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={{ width: width ?? "100%", aspectRatio: ratio, borderRadius: radius, borderCurve: "continuous", overflow: "hidden", justifyContent: "flex-end" }}>
      <PandaPhoto id={id} name={name} />
      {words ? <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundImage: ON_PHOTO.foot }]} /> : null}
      {children}
    </View>
  );
}
