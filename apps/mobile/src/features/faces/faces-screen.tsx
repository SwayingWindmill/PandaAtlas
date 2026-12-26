import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadFailed } from "@/components/load-failed";
import { SHEET_OVER, Scene, Sheet } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { Title, Words } from "@/components/words";
import { FACE, LIFT, PALETTE } from "@/design/colors";
import { localToday } from "@/features/engagement/seen";
import { useNow } from "@/features/my-panda/store";
import { DrawnFace } from "@/features/portraits/drawn-face";
import { AfterReveal, HERO_FLOOR, Hero, PAGE_WIDTH } from "@/features/portraits/hero";
import { PandaHead } from "@/features/portraits/panda-picture";
import { PICTURES } from "@/features/portraits/pictures";
import { Shelf } from "@/features/portraits/shelf";
import { type Panda, ageOf, hasPicture, rosterQueryOptions } from "@/features/roster/roster";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { useColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { FaceWall } from "./face-wall";
import { rememberFace, useKnownFaces } from "./known";
import { ROUND, facesOf, optionsFor } from "./round";
import { countFace, useFoundToday } from "./today";

/** One that it could be. After a wrong guess it shows its own face, to be held against the one above. */
function Option({ panda, met, head, wrong, onPress }: { panda: Panda; met: boolean; head: number; wrong: boolean; onPress: () => void }) {
  const still = useReducedMotion();
  const shake = useSharedValue(0);
  const shaken = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  function press() {
    onPress();
    if (!still) shake.set(withSequence(withTiming(-7, { duration: 50 }), withTiming(6, { duration: 80 }), withTiming(-3, { duration: 70 }), withTiming(0, { duration: 60 })));
  }
  return (
    <Animated.View style={[{ width: "50%" }, shaken]}>
      <Pressable role="button" accessibilityLabel={wrong ? `不是${panda.name}` : panda.name} disabled={wrong} onPress={press} className="items-center gap-1.5 p-2 active:opacity-70">
        {met ? (
          <View className="h-15 w-full items-center justify-center rounded-pill" style={wrong ? undefined : { backgroundColor: FACE.fur, boxShadow: LIFT.cut }}>
            {wrong ? <DrawnFace slug={panda.slug} width={64} /> : <Text variant="headline" style={{ color: FACE.patch }}>{panda.name}</Text>}
          </View>
        ) : (
          <View className="items-center justify-center" style={{ height: head }}>
            {wrong ? <DrawnFace slug={panda.slug} width={head} /> : <View style={{ borderRadius: head / 2, boxShadow: LIFT.cut }}><PandaHead slug={panda.slug} size={head} /></View>}
          </View>
        )}
        {met && !wrong ? null : <Text className={wrong ? undefined : "font-strong"}>{wrong ? `这是${panda.name}` : panda.name}</Text>}
      </Pressable>
    </Animated.View>
  );
}

function Question({ at, answer, pandas, seed, met, onRight }: { at: number; answer: Panda; pandas: readonly Panda[]; seed: string; met: boolean; onRight: () => void }) {
  const window = useWindowDimensions();
  const width = Math.min(window.width, PAGE_WIDTH);
  // All of it is on the screen at once, so nothing has to be kept in mind while scrolling.
  const face = Math.min(width * (met ? 0.84 : 0.7), window.height * 0.36, 360);
  const head = Math.max(76, Math.min(124, window.height * 0.145));
  const [wrong, setWrong] = useState<ReadonlySet<string>>(new Set());
  const [options] = useState(() => optionsFor(answer, pandas, seed, PICTURES[answer.slug]?.alike));
  const missed = options.find(({ id }) => id === [...wrong].at(-1));
  return (
    <>
      <View className="px-gutter">
        <Text variant="display" accessibilityRole="header">这是谁？</Text>
        <Text accessibilityLiveRegion="polite" className={cn(missed && "font-strong")}>
          {missed ? `不是${missed.name}，再看看耳朵和眼圈` : `第 ${(at % ROUND) + 1} 只，一共 ${ROUND} 只`}
        </Text>
      </View>
      <View className="items-center py-6" accessible accessibilityLabel="画出来的一张熊猫脸">
        <DrawnFace slug={answer.slug} width={face} />
      </View>
      <View className="flex-row flex-wrap px-3">
        {options.map((panda) => (
          <Option
            key={panda.id}
            panda={panda}
            met={met}
            head={head}
            wrong={wrong.has(panda.id)}
            onPress={() => {
              if (panda.id === answer.id) return onRight();
              selectionHaptic();
              setWrong(new Set([...wrong, panda.id]));
            }}
          />
        ))}
      </View>
    </>
  );
}

function Found({ panda, known, last, onNext }: { panda: Panda; known: number; last: boolean; onNext: () => void }) {
  const now = useNow();
  const facts = [ageOf(panda, now), panda.home ? `住在${panda.home.name}` : null].filter(Boolean).join("，");
  const { height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [covered, setCovered] = useState(0);
  return (
    <View accessibilityLiveRegion="polite" style={{ minHeight: height }}>
      {/* The room lights up as the view draws back from the face. Its floor runs on under the sheet that is still to come. */}
      {covered > 0 ? (
        <Animated.View entering={FadeIn.delay(500).duration(700)} style={StyleSheet.absoluteFill}>
          <Scene floor={Math.max(0, height - covered) + HERO_FLOOR + 84 + SHEET_OVER} />
        </Animated.View>
      ) : null}
      <View style={{ paddingTop: top + 28, paddingBottom: SHEET_OVER }} onLayout={({ nativeEvent }) => setCovered(nativeEvent.layout.height)}>
        <Hero slug={panda.slug} name={panda.name} fromFace />
        <AfterReveal plays>
          <View className="w-full max-w-120 self-center px-gutter py-4">
            <Text className="font-strong">{`猜对了，你认识 ${known} 只了`}</Text>
            {facts ? <Text variant="footnote">{facts}</Text> : null}
          </View>
        </AfterReveal>
      </View>
      <AfterReveal plays className="grow">
        <Sheet>
          <View className="w-full max-w-120 gap-2 self-center px-gutter pt-6">
            <Words main wide label={last ? "看看这三只" : "下一只"} onPress={onNext} />
            <Words icon="book" label="它的故事" href={{ pathname: "/pandas/[slug]", params: { slug: panda.slug } }} />
          </View>
        </Sheet>
      </AfterReveal>
    </View>
  );
}

function Finished({ faces, remembered, unknown, onMore }: { faces: readonly Panda[]; remembered: readonly Panda[]; unknown: number; onMore: () => void }) {
  return (
    <View className="w-full max-w-120 self-center px-gutter pt-2">
      <Text variant="display" accessibilityRole="header">三只都认出来了</Text>
      <Text className="pt-2 pb-5 text-soft">{unknown > 0 ? "明天再来认三只。等不及，现在就接着认。" : `一共 ${remembered.length} 只，你全都认识了。`}</Text>
      <View className="-mx-gutter"><Shelf pandas={faces.map(({ id, slug, name }) => ({ id, slug, name }))} onPress={({ slug }) => router.push({ pathname: "/pandas/[slug]", params: { slug } })} /></View>
      <Words main wide label="再认三只" onPress={onMore} />
      <Title className="pt-9 pb-4">{`你认识 ${remembered.length} 只了`}</Title>
      <FaceWall remembered={remembered} unknown={unknown} />
    </View>
  );
}

function Game({ pandas, day, foundToday }: { pandas: readonly Panda[]; day: string; foundToday: number }) {
  const { page } = useColors();
  const insets = useSafeAreaInsets();
  const known = useKnownFaces() ?? [];
  const [at, setAt] = useState(foundToday);
  const [phase, setPhase] = useState<"ask" | "found" | "finished">(foundToday > 0 && foundToday % ROUND === 0 ? "finished" : "ask");
  const round = Math.floor((phase === "finished" ? at - 1 : at) / ROUND);
  const faces = facesOf(day, round, pandas);
  const answer = faces[at % ROUND]!;
  const remembered = known.toReversed().flatMap((id) => pandas.find((panda) => panda.id === id) ?? []);
  function right() {
    successHaptic();
    void rememberFace(answer.id);
    void countFace(day);
    setPhase("found");
  }
  function next() {
    const following = at + 1;
    setAt(following);
    setPhase(following % ROUND === 0 ? "finished" : "ask");
  }

  return (
    <View className="flex-1 bg-page">
      {phase === "finished" ? null : <Scene faces />}
      <StatusBar style={page === PALETTE.dark.page ? "light" : "dark"} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ width: "100%", paddingTop: phase === "found" ? 0 : insets.top + 12, paddingBottom: phase === "found" ? 0 : 28 }}>
        {phase === "ask" ? (
          <View className="w-full max-w-120 self-center">
            <Question key={`${at}`} at={at} answer={answer} pandas={pandas} seed={`${day}-${at}`} met={known.includes(answer.id)} onRight={right} />
          </View>
        ) : phase === "found" ? (
          <Found key={answer.id} panda={answer} known={new Set([...known, answer.id]).size} last={at % ROUND === ROUND - 1} onNext={next} />
        ) : (
          <Finished faces={faces} remembered={remembered} unknown={pandas.length - remembered.length} onMore={() => setPhase("ask")} />
        )}
      </ScrollView>
    </View>
  );
}

/** Three drawn faces a day, to be told by their ears, their heads and their eyes. */
export function FacesScreen() {
  const day = localToday(useNow());
  const found = useFoundToday();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const pictured = roster?.filter(hasPicture) ?? [];
  if (roster && found !== null && pictured.length >= ROUND) return <Game key={day} pandas={pictured} day={day} foundToday={found} />; // The tab stays alive for days: each has its own game.
  return (
    <View className="flex-1 justify-center gap-4 bg-page px-gutter">
      {isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">熊猫正在过来</Text>}
    </View>
  );
}
