import { faceWall, photosOf } from "@zhipanda/my-panda/questions";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { Text } from "@/components/ui/text";
import { ASK, BLACK } from "@/design/colors";
import type { Panda } from "@/features/roster/roster";
import { useColors } from "@/lib/theme";

import { Head, Patches } from "./head";

const ACROSS = 4;

function Known({ panda, size }: { panda: Panda; size: number }) {
  return (
    <Pressable role="link" accessibilityLabel={`${panda.name}，认识了`} onPress={() => router.push({ pathname: "/angles/[slug]", params: { slug: panda.slug } })} style={{ width: size, height: size }} className="active:opacity-70">
      <Animated.View entering={FadeIn.duration(900)} className="flex-1"><Head slug={panda.slug} photo={photosOf(panda)[0]!} width={size} height={size} /></Animated.View>
    </Pressable>
  );
}

/** Of a panda that is not known yet there is nothing to be seen but its eye patches. */
function Unknown({ panda, size }: { panda: Panda; size: number }) {
  const traced = photosOf(panda).find(({ eyes }) => eyes);
  return (
    <View aria-hidden className="items-center justify-center" style={{ width: size, height: size }}>
      {traced ? <Patches photo={traced} size={size * 0.62} color={ASK.unknown} /> : <Text role="none" variant="title" style={{ color: ASK.unknown }}>?</Text>}
    </View>
  );
}

/** Everyone who can be asked about, side by side without a gap. */
export function FaceWall({ known, unknown, width }: { known: readonly Panda[]; unknown: readonly Panda[]; width: number }) {
  const size = width / ACROSS;
  return (
    <View className="flex-row flex-wrap" style={{ width, backgroundColor: BLACK }}>
      {faceWall(known, unknown).map(({ panda, lit }) => (lit ? <Known key={panda.id} panda={panda} size={size} /> : <Unknown key={panda.id} panda={panda} size={size} />))}
    </View>
  );
}

/** Only the faces a fan knows, and how many are left to be found. */
export function KnownFaces({ known, unknown, width }: { known: readonly Panda[]; unknown: number; width: number }) {
  const { ground } = useColors();
  const size = width / ACROSS;
  return (
    <View className="flex-row flex-wrap" style={{ width }}>
      {known.map((panda) => <Known key={panda.id} panda={panda} size={size} />)}
      {unknown > 0 ? (
        <View accessible accessibilityLabel={`还有 ${unknown} 只没认`} className="items-center justify-center" style={{ width: size, height: size, backgroundColor: ground }}>
          <Text variant="title" role="none">{unknown}</Text>
          <Text variant="label" className="text-soft">还没认</Text>
        </View>
      ) : null}
    </View>
  );
}
