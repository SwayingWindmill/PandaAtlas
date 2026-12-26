import { useQuery } from "@tanstack/react-query";
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadFailed } from "@/components/load-failed";
import { useTabBarRoom } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ON_PHOTO, PINK, ROOM } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { useNow, useToday } from "@/features/my-panda/store";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { PhotoCredit, Round } from "@/features/portraits/panda-photo";
import { type Panda, ageOf, hasFace, rosterQueryOptions } from "@/features/roster/roster";

import { FaceWall } from "./face-wall";
import { Names } from "./guess";
import { useKnownFaces } from "./known";
import { ROUND, facesOf, optionsFor } from "./round";
import { useFoundToday } from "./today";

const WHITE = { color: ON_PHOTO.ink } as const;

/** Which of the three it is. */
function Dots({ at }: { at: number }) {
  return (
    <View className="flex-row gap-2" accessible accessibilityLabel={`第 ${at + 1} 只，一共 ${ROUND} 只`}>
      {Array.from({ length: ROUND }, (_, index) => <View key={index} className="size-3 rounded-pill" style={{ backgroundColor: index <= at ? PINK.flat : ROOM.quiet }} />)}
    </View>
  );
}

/** One face, and who it could be. Once it is told, the names make way for what there is to say of it. */
function Face({ panda, options, day, at, told, known, onRight, onNext }: { panda: Panda; options: readonly Panda[]; day: string; at: number; told: boolean; known: number; onRight: () => void; onNext: () => void }) {
  const now = useNow();
  const window = useWindowDimensions();
  const [missed, setMissed] = useState<Panda | null>(null);
  // All of it is on the screen at once, so nothing has to be kept in mind while scrolling.
  const size = Math.min(Math.min(window.width, PAGE_WIDTH) * 0.92, window.height * 0.43);
  const facts = [ageOf(panda, now), panda.home ? `住在${panda.home.name}` : null].filter(Boolean).join("，");
  return (
    <>
      <View className="min-h-14 flex-row items-center justify-between gap-4">
        <Text variant="display" accessibilityRole="header" numberOfLines={1} className="shrink" style={WHITE}>{told ? panda.name : "它是谁？"}</Text>
        <Dots at={at} />
      </View>
      <View className="items-center pt-5 pb-6" accessible accessibilityLabel={told ? `${panda.name}的脸` : "一张熊猫脸"}>
        <Round panda={panda} size={size} ring={13} close={0.86} secret={!told} />
      </View>
      <View accessibilityLiveRegion="polite">
        {told ? (
          <Animated.View entering={FadeInDown.duration(320)} className="gap-1">
            <Text variant="headline" style={WHITE}>{`猜对了，你认识 ${known} 只了`}</Text>
            {facts ? <Text style={[WHITE, { opacity: 0.8 }]}>{facts}</Text> : null}
            <PhotoCredit panda={panda} />
            <View className="pt-4"><Words main wide label={at === ROUND - 1 ? "看看这三只" : "下一只"} onPress={onNext} /></View>
            <View className="items-center">
              <Text role="link" className="px-4 py-3 font-strong" style={WHITE} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })}>它的故事</Text>
            </View>
          </Animated.View>
        ) : (
          <>
            <Text className="min-h-8 pb-1 text-center" style={[WHITE, { opacity: missed ? 1 : 0.75 }]}>{missed ? `不是${missed.name}，再看看耳朵和眼圈` : "看耳朵，看眼圈，看脸有多圆"}</Text>
            <View className="-mx-1.5"><Names answer={panda} options={options} day={day} onWrong={setMissed} onRight={onRight} /></View>
          </>
        )}
      </View>
    </>
  );
}

function Finished({ faces, remembered, unknown, onMore }: { faces: readonly Panda[]; remembered: readonly Panda[]; unknown: number; onMore: () => void }) {
  return (
    <>
      <Text variant="display" accessibilityRole="header" style={WHITE}>三只都认出来了</Text>
      <Text className="pt-2 pb-7" style={[WHITE, { opacity: 0.8 }]}>{unknown > 0 ? "明天再来认三只。等不及，现在就接着认。" : `一共 ${remembered.length} 只，你全都认识了。`}</Text>
      <View className="flex-row justify-between pb-8">
        {faces.map((panda) => (
          <Pressable key={panda.id} role="link" accessibilityLabel={`${panda.name}的故事`} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} className="items-center active:opacity-80">
            <Round panda={panda} size={104} ring={5} />
            <Text variant="headline" role="none" className="pt-3 font-display" style={WHITE}>{panda.name}</Text>
          </Pressable>
        ))}
      </View>
      <Words main wide label="再认三只" onPress={onMore} />
      <Text variant="title" className="pt-10 pb-5" style={WHITE}>{`你认识 ${remembered.length} 只了`}</Text>
      <FaceWall remembered={remembered} unknown={unknown} dark />
    </>
  );
}

function Game({ pandas, day, found }: { pandas: readonly Panda[]; day: string; found: number }) {
  const insets = useSafeAreaInsets();
  const room = useTabBarRoom();
  const known = useKnownFaces() ?? [];
  /** The one just told, while there is something to say of it. */
  const [told, setTold] = useState<{ at: number } | null>(null);
  const [more, setMore] = useState(false);
  const at = told?.at ?? found;
  const finished = !told && !more && found > 0 && found % ROUND === 0;
  const faces = facesOf(day, Math.floor((finished ? found - 1 : at) / ROUND), pandas);
  const panda = faces[at % ROUND]!;
  const remembered = known.toReversed().flatMap((id) => pandas.find((one) => one.id === id) ?? []);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ width: "100%", maxWidth: PAGE_WIDTH, alignSelf: "center", paddingHorizontal: GUTTER, paddingTop: insets.top + 14, paddingBottom: room + 24 }}>
      {finished ? (
        <Finished faces={faces} remembered={remembered} unknown={pandas.length - remembered.length} onMore={() => setMore(true)} />
      ) : (
        <Face
          key={at}
          panda={panda}
          options={optionsFor(panda, pandas, `${day}-${at}`)}
          day={day}
          at={at % ROUND}
          told={told !== null}
          known={new Set([...known, panda.id]).size}
          onRight={() => {
            setMore(false);
            setTold({ at });
          }}
          onNext={() => setTold(null)}
        />
      )}
    </ScrollView>
  );
}

/** Three faces a day, to be told by their ears, their heads and the patches around their eyes. */
export function FacesScreen() {
  const day = useToday();
  const found = useFoundToday();
  const focused = useIsFocused();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const pandas = roster?.filter(hasFace) ?? [];
  return (
    <View className="flex-1 justify-center" style={{ backgroundColor: ROOM.flat, backgroundImage: ROOM.lit }}>
      {focused ? <StatusBar style="light" /> : null}
      {roster && found !== null && pandas.length >= ROUND ? (
        // The tab stays alive for days: each has its own game.
        <Game key={day} pandas={pandas} day={day} found={found} />
      ) : (
        <View className="gap-4 px-gutter">
          {isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline" style={WHITE}>熊猫正在过来</Text>}
        </View>
      )}
    </View>
  );
}
