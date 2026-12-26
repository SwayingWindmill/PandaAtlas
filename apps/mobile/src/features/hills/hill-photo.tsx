import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { HILL_TYPE } from "@/design/hill-type";

import { Ridge } from "./ridge";

/** A photo seen between two hills: `above` hangs over its top, `below` rises at its foot. One that cannot be read leaves nothing behind. */
export function HillPhoto({ url, label, credit, above, below, ink }: { url: string; label: string; credit: string | null; above: string; below: string; ink: string }) {
  const [shape, setShape] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <>
      <View style={[shape ? { aspectRatio: Math.max(0.72, shape) } : styles.coming, { backgroundColor: below }]}>
        <Image
          source={url}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={200}
          accessible
          accessibilityLabel={label}
          onLoad={({ source }) => setShape(source.width / Math.max(1, source.height))}
          onError={() => setFailed(true)}
        />
        <Ridge edge="over" color={above} style={{ top: -1 }} />
        <Ridge edge="fall" color={below} style={styles.foot} />
      </View>
      <View style={[styles.credit, { backgroundColor: below }]}>
        {credit && shape ? <Text style={[HILL_TYPE.small, { color: ink }]}>{credit}</Text> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  coming: { height: 60 },
  foot: { bottom: -1 },
  credit: { paddingHorizontal: 22, paddingTop: 4, paddingBottom: 36, minHeight: 36 },
});
