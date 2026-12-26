import { Image } from "expo-image";
import { useState } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { PALETTE } from "@/design/colors";
import { useColors } from "@/lib/theme";

import { PICTURES } from "./pictures";

const SHADOW = require("../../../assets/scene/shadow.webp") as number;

/** One panda sitting, with its shadow on the ground. `height` is that of a usual one; a big one comes a little bigger. An `alive` one moves, where there is a clip of it. */
export function PandaPicture({ slug, height, large = false, alive = false }: { slug: string; height: number; large?: boolean; alive?: boolean }) {
  const still = useReducedMotion();
  const [moving, setMoving] = useState<string | null>(null);
  const picture = PICTURES[slug];
  if (!picture) return null;
  const tall = height * picture.tall;
  const width = tall * picture.shape;
  const clip = alive && !still ? picture.moving : undefined;
  return (
    <View aria-hidden style={{ height: tall, width }}>
      <Image source={SHADOW} tintColor={PALETTE.dark.shade} style={{ position: "absolute", left: -width * 0.14, width: width * 1.28, height: tall * 0.24, bottom: -tall * 0.07, opacity: 0.7 }} contentFit="fill" accessible={false} />
      <Image source={large ? picture.large : picture.small} style={{ height: tall, width, opacity: clip && moving === slug ? 0 : 1 }} contentFit="contain" allowDownscaling={!large} accessible={false} />
      {clip ? (
        <Image
          source={clip.source}
          key={slug}
          onLoad={() => setMoving(slug)}
          style={{ position: "absolute", left: -clip.left * tall, top: -clip.top * tall, width: clip.width * tall, height: clip.height * tall }}
          contentFit="contain"
          allowDownscaling={false}
          accessible={false}
        />
      ) : null}
    </View>
  );
}

/** How much of the width of a window lies between its eyes: its face fills most of it. */
const CLOSE = 0.275;
/** A round window cuts off the corners, where the ears are. */
const CLOSE_ROUND = 0.245;

/** Its head and shoulders, close enough to tell its face, `width` wide. Lies in something that cuts off the rest. */
export function PandaBust({ slug, width, tall, close = CLOSE }: { slug: string; width: number; tall: number; close?: number }) {
  const picture = PICTURES[slug];
  if (!picture) return null;
  const { x, y, apart } = picture.face;
  const h = (width * close) / apart;
  const w = h * picture.shape;
  return <Image source={picture.large} style={{ position: "absolute", width: w, height: h, left: width / 2 - x * w, top: tall * 0.52 - y * h }} contentFit="contain" accessible={false} />;
}

/** The same in a round window. */
export function PandaHead({ slug, size }: { slug: string; size: number }) {
  const { stageLight } = useColors();
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: stageLight }}>
      <PandaBust slug={slug} width={size} tall={size} close={CLOSE_ROUND} />
    </View>
  );
}
