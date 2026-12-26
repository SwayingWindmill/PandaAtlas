import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Nook } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { DrawnFace } from "@/features/portraits/drawn-face";
import type { Panda } from "@/features/roster/roster";

const ACROSS = 4;

/** The faces a fan knows, the last one found first; blanks make up the last row while there are more to find. */
export function FaceWall({ remembered, unknown }: { remembered: readonly Panda[]; unknown: number }) {
  const blanks = Math.min(unknown, (ACROSS - (remembered.length % ACROSS)) % ACROSS);
  return (
    <Nook faces className="mb-6 flex-row flex-wrap px-2 pt-5 pb-1">
      {remembered.map((panda) => (
        <Pressable key={panda.id} role="link" accessibilityLabel={panda.name} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} style={{ width: `${100 / ACROSS}%` }} className="items-center gap-1 pb-4 active:opacity-70">
          <DrawnFace slug={panda.slug} width={72} />
          <Text variant="footnote" className="font-strong" numberOfLines={1}>{panda.name}</Text>
        </Pressable>
      ))}
      {Array.from({ length: blanks }, (_, index) => (
        <View key={index} aria-hidden style={{ width: `${100 / ACROSS}%` }} className="items-center pb-4">
          <DrawnFace width={72} />
        </View>
      ))}
    </Nook>
  );
}
