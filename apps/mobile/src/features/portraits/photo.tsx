import { Image } from "expo-image";
import { useState } from "react";
import { View } from "react-native";

import { Text } from "@/components/ui/text";

const TALLEST = 1.25;

/** A real photo across the whole page, with who took it. One that does not load is not there. */
export function Photo({ url, label, credit, onGone }: { url: string; label: string; credit: string | null; onGone?: () => void }) {
  const [shape, setShape] = useState(1.5);
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <View>
      <Image
        source={url}
        accessibilityLabel={label}
        className="bg-ground"
        style={{ width: "100%", aspectRatio: Math.max(1 / TALLEST, shape) }}
        contentFit="cover"
        transition={200}
        onLoad={({ source }) => source.height > 0 && setShape(source.width / source.height)}
        onError={() => {
          setGone(true);
          onGone?.();
        }}
      />
      {credit ? <Text variant="footnote" className="px-gutter pt-2 pb-5 text-soft">{credit}</Text> : <View className="h-5" />}
    </View>
  );
}
