import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Nook } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { DrawnFace } from "@/features/portraits/drawn-face";
import type { Panda } from "@/features/roster/roster";

const ACROSS = 4;
/** Faces still to be found that are shown: enough to make up the last rows, not a page of blanks. */
const STILL_HIDDEN = 8;

/** The faces a fan knows, the last one found first, and room for those that are still to come. */
export function FaceWall({ remembered, unknown }: { remembered: readonly Panda[]; unknown: number }) {
  const blanks = Math.min(unknown, STILL_HIDDEN - (remembered.length % ACROSS));
  return (
    <Nook faces className="mb-6 flex-row flex-wrap px-2 pt-5 pb-1">
      {remembered.map((panda) => (
        <Pressable key={panda.id} role="link" accessibilityLabel={panda.name} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} style={{ width: `${100 / ACROSS}%` }} className="items-center gap-1 pb-4 active:opacity-70">
          <DrawnFace slug={panda.slug} width={72} />
          <Text variant="footnote" className="font-strong" numberOfLines={1}>{panda.name}</Text>
        </Pressable>
      ))}
      {Array.from({ length: Math.max(0, blanks) }, (_, index) => (
        <View key={index} aria-hidden style={{ width: `${100 / ACROSS}%` }} className="items-center pb-4">
          <DrawnFace width={72} />
        </View>
      ))}
    </Nook>
  );
}
