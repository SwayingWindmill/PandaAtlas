import { Image } from "expo-image";
import { View } from "react-native";

import { PALETTE } from "@/design/colors";
import { useColors } from "@/lib/theme";

import { PICTURES } from "./pictures";

const SHADOW = require("../../../assets/scene/shadow.webp") as number;

/** One panda sitting, with its shadow on the ground. `height` is that of a usual one; a big one comes a little bigger. */
export function PandaPicture({ slug, height, large = false }: { slug: string; height: number; large?: boolean }) {
  const picture = PICTURES[slug];
  if (!picture) return null;
  const tall = height * picture.tall;
  const width = tall * picture.shape;
  return (
    <View aria-hidden style={{ height: tall, width }}>
      <Image source={SHADOW} tintColor={PALETTE.dark.shade} style={{ position: "absolute", left: -width * 0.12, width: width * 1.24, height: tall * 0.2, bottom: -tall * 0.075, opacity: 0.62 }} contentFit="fill" accessible={false} />
      <Image source={large ? picture.large : picture.small} style={{ height: tall, width }} contentFit="contain" allowDownscaling={!large} accessible={false} />
    </View>
  );
}

/** Its head in a round window, close enough to tell its face. */
export function PandaHead({ slug, size }: { slug: string; size: number }) {
  const { ground } = useColors();
  const picture = PICTURES[slug];
  if (!picture) return null;
  const { x, y, apart } = picture.face;
  const height = (size * 0.27) / apart;
  const width = height * picture.shape;
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: ground }}>
      <Image source={picture.large} style={{ position: "absolute", width, height, left: size / 2 - x * width, top: size * 0.55 - y * height }} contentFit="contain" accessible={false} />
    </View>
  );
}
