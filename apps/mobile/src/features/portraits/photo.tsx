import { Image } from "expo-image";
import { useState } from "react";
import { View } from "react-native";

import { Text } from "@/components/ui/text";
import { LIFT } from "@/design/colors";

const TALLEST = 1.25;

/** A real photo as wide as the words, with who took it. One that does not load is not there. */
export function Photo({ url, label, credit, onGone }: { url: string; label: string; credit: string | null; onGone?: () => void }) {
  const [shape, setShape] = useState(1.5);
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <View className="pb-7">
      <View style={{ borderRadius: 28, borderCurve: "continuous", boxShadow: LIFT.photo }}>
        <Image
          source={url}
          accessibilityLabel={label}
          className="bg-line"
          style={{ width: "100%", aspectRatio: Math.max(1 / TALLEST, shape), borderRadius: 28, borderCurve: "continuous" }}
          contentFit="cover"
          transition={200}
          onLoad={({ source }) => source.height > 0 && setShape(source.width / source.height)}
          onError={() => {
            setGone(true);
            onGone?.();
          }}
        />
      </View>
      {credit ? <Text variant="label" className="pt-2.5 text-soft">{credit}</Text> : null}
    </View>
  );
}
