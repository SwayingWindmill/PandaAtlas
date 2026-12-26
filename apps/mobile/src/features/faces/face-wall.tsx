import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { ON_PHOTO, ROOM } from "@/design/colors";
import { Round } from "@/features/portraits/panda-photo";
import type { Panda } from "@/features/roster/roster";
import { useColors } from "@/lib/theme";

const ACROSS = 4;
const SIZE = 72;

/** The faces a fan knows, the last one found first; blanks make up the last row while there are more to find. */
export function FaceWall({ remembered, unknown, dark = false }: { remembered: readonly Panda[]; unknown: number; dark?: boolean }) {
  const { ground, soft } = useColors();
  const blanks = Math.min(unknown, (ACROSS - (remembered.length % ACROSS)) % ACROSS);
  const cell = { width: `${100 / ACROSS}%` } as const;
  return (
    <View className="flex-row flex-wrap gap-y-5 pb-6">
      {remembered.map((panda) => (
        <Pressable key={panda.id} role="link" accessibilityLabel={panda.name} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} style={cell} className="items-center gap-1.5 active:opacity-70">
          <Round panda={panda} size={SIZE} />
          <Text variant="footnote" className="font-strong" numberOfLines={1} style={dark ? { color: ON_PHOTO.ink } : undefined}>{panda.name}</Text>
        </Pressable>
      ))}
      {Array.from({ length: blanks }, (_, index) => (
        <View key={index} aria-hidden style={cell} className="items-center">
          <View className="items-center justify-center" style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: dark ? ROOM.quiet : ground }}>
            <Text role="none" variant="title" style={{ color: dark ? ROOM.soft : soft, opacity: 0.6 }}>？</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
