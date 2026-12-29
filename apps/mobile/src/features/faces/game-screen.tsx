import { useQuery } from "@tanstack/react-query";
import { type FaceMemory, facesDue, visitorDay } from "@zhipanda/my-panda";
import { type FacePanda, type FaceQuestion, boxIn, eyesIn, faceRound, photoId } from "@zhipanda/my-panda/questions";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeInLeft } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadFailed } from "@/components/load-failed";
import { IconButton } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ASK, BLACK, ON_PHOTO } from "@/design/colors";
import { HEROES } from "@/features/portraits/heroes";
import { GREY } from "@/features/portraits/panda-photo";

import { askedQueryOptions } from "./asked";
import { Laid } from "./glide";
import { photoSource } from "./head";
import { answerFace, useFaceMemory } from "./known";
import { type Found, Question } from "./question";

const WHITE = { color: ON_PHOTO.ink } as const;
/** On a tablet the game stays as narrow as on a phone held upright. */
const NARROW = 0.72;

const leave = () => (router.canGoBack() ? router.back() : router.replace("/faces"));

const PATIENCE = 3000;

async function fetchPhotos({ kind, answer, beside, options }: FaceQuestion): Promise<void> {
  const shown = [answer, ...(beside ? [beside] : []), ...(kind === "match" ? [] : options)];
  const urls = shown.map(({ panda, photo }) => photoSource(panda.slug, photo)).filter((source) => typeof source === "string");
  if (urls.length > 0) await Image.prefetch(urls);
}

interface Playing {
  round: number;
  questions: readonly FaceQuestion[];
  step: number;
  found: readonly Found[];
}

function deal(pandas: readonly FacePanda[], memory: FaceMemory, round: number, before: readonly FaceQuestion[] = [], due = facesDue(memory, visitorDay(new Date()))): Playing {
  const questions = faceRound({
    pandas,
    round,
    known: new Set(memory.known),
    due,
    seen: new Set(memory.seen),
    recent: new Set(before.map(({ answer }) => answer.panda.id)),
    large: (slug) => slug in HEROES,
  });
  return { round, questions, step: 0, found: [] };
}

/** One pair of eyes from side to side. Whoever took more than one try is in the dark. */
function Eyes({ found: { question: { answer: { panda, photo } }, missed }, index, width, height }: { found: Found; index: number; width: number; height: number }) {
  const rect = eyesIn(photo, width, height, 0.57);
  const { left, top } = boxIn(photo, rect);
  return (
    <Animated.View entering={FadeInLeft.delay(index * 90).duration(420)} style={{ width, height, overflow: "hidden", isolation: missed && GREY ? "isolate" : undefined }}>
      <Laid key={`${left} ${top}`} slug={panda.slug} photo={photo} rect={rect} />
      {missed ? <View style={[StyleSheet.absoluteFill, { backgroundColor: ASK.missed }]} /> : null}
      {missed && GREY ? <View style={[StyleSheet.absoluteFill, { backgroundColor: BLACK, mixBlendMode: "saturation" }]} /> : null}
      <Pressable role="link" accessibilityLabel={`${panda.name}，${missed ? "认错过" : "认对了"}`} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} className="flex-1 justify-end px-4 pb-1.5 active:opacity-70">
        <Text variant="title" role="none" style={[WHITE, { textShadowColor: BLACK, textShadowRadius: 12 }]}>{panda.name}</Text>
      </Pressable>
    </Animated.View>
  );
}

function Finished({ found, width, onMore }: { found: readonly Found[]; width: number; onMore: () => void }) {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const missed = found.filter((one) => one.missed).length;
  const none = found.length === 0;
  return (
    <View className="flex-1" style={{ paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 14) + 12 }}>
      <View className="px-gutter pb-5">
        <Text variant="poster" accessibilityRole="header" style={WHITE} numberOfLines={1} adjustsFontSizeToFit>{none ? "照片没读出来" : missed === 0 ? "全都认对了" : missed === found.length ? "先混个脸熟" : `认出 ${found.length - missed} 只`}</Text>
        <Text style={WHITE}>{none ? "连上网，再来一轮。" : missed === 0 ? "下一轮换几只来考你。" : "暗下去的，过两天再来考你。"}</Text>
      </View>
      <View className="flex-1" onLayout={({ nativeEvent: { layout } }) => setHeight(layout.height)}>
        {height > 0 ? found.map((one, index) => <Eyes key={one.question.answer.panda.id} found={one} index={index} width={width} height={height / found.length} />) : null}
      </View>
      <View className="flex-row items-center gap-4 px-gutter pt-5">
        <View className="flex-1"><Words main wide label="再来五题" onPress={onMore} /></View>
        <Words label="回墙上" ink={ON_PHOTO.ink} onPress={leave} />
      </View>
    </View>
  );
}

/** The kind of round that starts by asking for a name. */
const NAMED = 1;

function Game({ pandas, memory, who }: { pandas: readonly FacePanda[]; memory: FaceMemory; who: FacePanda | undefined }) {
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: Math.min(window.width, window.height * NARROW), height: window.height });
  // Who starts out is asked for a famous one by name; later on it is one kind of round or the other.
  const [playing, setPlaying] = useState(() => (who ? deal(pandas, memory, NAMED, [], [who.id]) : deal(pandas, memory, memory.known.length + memory.missed.length)));
  const { questions, step, found, round } = playing;
  const question = questions[step];
  const upcoming = questions[step + 1];
  useEffect(() => {
    if (upcoming) void fetchPhotos(upcoming);
  }, [upcoming]);
  // The first photos come in together. If they take too long, each comes when it can.
  const [first] = useState(question);
  const [ready, setReady] = useState(first === undefined);
  useEffect(() => {
    if (!first) return;
    const start = () => setReady(true);
    const late = setTimeout(start, PATIENCE);
    void fetchPhotos(first).finally(start);
    return () => clearTimeout(late);
  }, [first]);

  function tell(one: Found) {
    const { answer: { panda, photo }, beside, kind } = one.question;
    setPlaying({ ...playing, found: [...found, one] });
    // The cub it was is one more side of it.
    const photos = kind === "grow" && beside ? [photo, beside.photo] : [photo];
    void answerFace({ pandaId: panda.id, correct: !one.missed, photos: photos.map((each) => photoId(panda, each)) });
  }
  const goOn = () => setPlaying({ ...playing, step: step + 1 });

  if (!ready) return <View className="flex-1 justify-center px-gutter"><Text variant="headline" style={WHITE}>熊猫正在过来</Text></View>;
  return (
    <View className="flex-1" onLayout={({ nativeEvent: { layout: { width, height } } }) => setSize({ width: Math.min(width, height * NARROW), height })}>
      <View className="flex-1 self-center" style={{ width: size.width }}>
        {question
          ? <Question key={`${round}-${step}`} question={question} step={step} steps={questions.length} size={size} seen={new Set(memory.seen)} onFound={tell} onNext={goOn} onSkip={goOn} onLeave={leave} />
          : <Finished found={found} width={size.width} onMore={() => setPlaying(deal(pandas, memory, round + 1, questions))} />}
      </View>
    </View>
  );
}

/** Rounds of five questions about the pandas' faces, from easy to hard, with nothing else on the screen. */
export function GameScreen() {
  const memory = useFaceMemory();
  // The panda a widget on the home screen asked about.
  const { who } = useLocalSearchParams<{ who?: string }>();
  const insets = useSafeAreaInsets();
  const { data: pandas, isError, refetch } = useQuery(askedQueryOptions());
  return (
    <View className="flex-1" style={{ backgroundColor: BLACK }}>
      {/* Photos go up to the top edge, and half of it may be white. */}
      <StatusBar hidden />
      {memory && pandas?.length ? <Game key={who} pandas={pandas} memory={memory} who={pandas.find(({ slug }) => slug === who)} /> : (
        <View className="flex-1 justify-center gap-4 px-gutter">
          <View className="absolute left-2" style={{ top: insets.top + 8 }}><IconButton icon="close" label="不玩了" color={ON_PHOTO.ink} onPress={leave} /></View>
          {isError || pandas?.length === 0 ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline" style={WHITE}>熊猫正在过来</Text>}
        </View>
      )}
    </View>
  );
}
