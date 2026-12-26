import { Image } from "expo-image";
import { View } from "react-native";

import { useColors } from "@/lib/theme";

import { PICTURES } from "./pictures";

/** One panda sitting. `height` is that of a usual one; a big one comes a little bigger. */
export function PandaPicture({ slug, height, large = false }: { slug: string; height: number; large?: boolean }) {
  const picture = PICTURES[slug];
  if (!picture) return null;
  const tall = height * picture.tall;
  return <Image source={large ? picture.large : picture.small} style={{ height: tall, width: tall * picture.shape }} contentFit="contain" allowDownscaling={!large} accessible={false} />;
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
