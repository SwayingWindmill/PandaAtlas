import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Band } from "@/components/band";
import { LoadFailed } from "@/components/load-failed";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { FACE, PALETTE } from "@/design/colors";
import { localToday } from "@/features/engagement/seen";
import { useNow } from "@/features/my-panda/store";
import { DrawnFace } from "@/features/portraits/drawn-face";
import { AfterReveal, Hero, PAGE_WIDTH } from "@/features/portraits/hero";
import { PandaHead } from "@/features/portraits/panda-picture";
import { PICTURES } from "@/features/portraits/pictures";
import { Shelf } from "@/features/portraits/shelf";
import { type Panda, ageOf, hasPicture, rosterQueryOptions } from "@/features/roster/roster";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { useColors } from "@/lib/theme";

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
          <View className="h-15 w-full items-center justify-center rounded-pill" style={{ backgroundColor: wrong ? "transparent" : FACE.fur }}>
            {wrong ? <DrawnFace slug={panda.slug} width={64} /> : <Text variant="headline" style={{ color: FACE.patch }}>{panda.name}</Text>}
          </View>
        ) : (
          <View className="items-center justify-center" style={{ height: head }}>
            {wrong ? <DrawnFace slug={panda.slug} width={head} /> : <PandaHead slug={panda.slug} size={head} />}
          </View>
        )}
        {met && !wrong ? null : <Text className={wrong ? "text-soft" : "font-strong text-ink"}>{wrong ? `这是${panda.name}` : panda.name}</Text>}
      </Pressable>
    </Animated.View>
  );
}

function Question({ answer, pandas, seed, met, onRight }: { answer: Panda; pandas: readonly Panda[]; seed: string; met: boolean; onRight: () => void }) {
  const window = useWindowDimensions();
  const width = Math.min(window.width, PAGE_WIDTH);
  // All of it is on the screen at once, so nothing has to be kept in mind while scrolling.
  const face = Math.min(width * (met ? 0.84 : 0.7), window.height * 0.36, 360);
  const head = Math.max(76, Math.min(124, window.height * 0.145));
  const [wrong, setWrong] = useState<ReadonlySet<string>>(new Set());
  const [options] = useState(() => optionsFor(answer, pandas, seed, PICTURES[answer.slug]?.alike));
  return (
    <>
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
  return (
    <View accessibilityLiveRegion="polite">
      <Hero slug={panda.slug} name={panda.name} fromFace />
      <AfterReveal plays>
        <Band className="px-gutter pb-5">
          <Text className="font-strong">{`猜对了，你认识 ${known} 只了`}</Text>
          {facts ? <Text className="text-soft">{facts}</Text> : null}
        </Band>
        <View className="flex-row items-center gap-x-6 px-gutter pt-5">
          <Words main label={last ? "看看这三只" : "下一只"} onPress={onNext} />
          <Words label="它的故事" href={{ pathname: "/pandas/[slug]", params: { slug: panda.slug } }} />
        </View>
      </AfterReveal>
    </View>
  );
}

function Finished({ faces, onMore }: { faces: readonly Panda[]; onMore: () => void }) {
  return (
    <View className="pt-2">
      <Text variant="display" accessibilityRole="header" className="px-gutter pb-8">三只都认出来了</Text>
      <Shelf pandas={faces} height={132} onPress={({ slug }) => router.push({ pathname: "/pandas/[slug]", params: { slug } })} />
      <View className="gap-2 px-gutter pt-7">
        <Text className="pb-3 text-soft">明天还有三只新的脸。</Text>
        <View className="flex-row items-center gap-x-6">
          <Words main label="再来三只" onPress={onMore} />
          <Words label="我记住的脸" href="/me" />
        </View>
      </View>
    </View>
  );
}

function Game({ pandas, foundToday }: { pandas: readonly Panda[]; foundToday: number }) {
  const { page, stage } = useColors();
  const insets = useSafeAreaInsets();
  const known = useKnownFaces() ?? [];
  const [day] = useState(localToday);
  const [at, setAt] = useState(foundToday);
  const [phase, setPhase] = useState<"ask" | "found" | "finished">(foundToday > 0 && foundToday % ROUND === 0 ? "finished" : "ask");
  const round = Math.floor((phase === "finished" ? at - 1 : at) / ROUND);
  const faces = facesOf(day, round, pandas);
  const answer = faces[at % ROUND]!;
  // The room lights up as the view draws back from the face.
  const light = useSharedValue(phase === "ask" ? 0 : 1);
  const room = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(light.get(), [0, 1], [stage, page]) }));

  function right() {
    successHaptic();
    void rememberFace(answer.id);
    void countFace();
    light.set(withDelay(500, withTiming(1, { duration: 700 })));
    setPhase("found");
  }
  function next() {
    const following = at + 1;
    setAt(following);
    if (following % ROUND === 0) return setPhase("finished");
    ask();
  }
  function ask() {
    light.set(withTiming(0, { duration: 250 }));
    setPhase("ask");
  }

  return (
    <Animated.View style={[{ flex: 1 }, room]}>
      <StatusBar style={page === PALETTE.dark.page ? "light" : "dark"} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ width: "100%", maxWidth: PAGE_WIDTH, alignSelf: "center", paddingTop: insets.top + 12, paddingBottom: 28 }}>
        {phase === "ask" ? (
          <>
            <View className="px-gutter">
              <Text variant="display" accessibilityRole="header" className="text-ink">这是谁？</Text>
              <Text className="text-soft">{`第 ${(at % ROUND) + 1} 只，一共 ${ROUND} 只`}</Text>
            </View>
            <Question key={`${at}`} answer={answer} pandas={pandas} seed={`${day}-${at}`} met={known.includes(answer.id)} onRight={right} />
          </>
        ) : phase === "found" ? (
          <Found key={answer.id} panda={answer} known={new Set([...known, answer.id]).size} last={at % ROUND === ROUND - 1} onNext={next} />
        ) : (
          <Finished faces={faces} onMore={ask} />
        )}
      </ScrollView>
      <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, height: insets.top }, room]} />
    </Animated.View>
  );
}

/** Three drawn faces a day, to be told by their ears, their heads and their eyes. */
export function FacesScreen() {
  const found = useFoundToday();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const pictured = roster?.filter(hasPicture) ?? [];
  if (roster && found !== null && pictured.length >= ROUND) return <Game pandas={pictured} foundToday={found} />;
  return (
    <View className="flex-1 justify-center gap-4 bg-page px-gutter">
      {isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">熊猫正在过来</Text>}
    </View>
  );
}
