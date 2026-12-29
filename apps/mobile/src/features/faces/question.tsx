import { visitorDay } from "@zhipanda/my-panda";
import { type FaceQuestion, type Rect, type Shown, boxIn, eyeIn, eyesAbove, eyesIn, faceClues, faceWords, headIn, photoId, photosOf } from "@zhipanda/my-panda/questions";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn, ZoomOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icons";
import { IconButton, OnPhoto } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ASK, BLACK, ON_PHOTO, PINK, ROOM } from "@/design/colors";
import { useNow } from "@/features/my-panda/store";
import { nameSize } from "@/features/portraits/cover";
import { CROWN, HEROES, HERO_FRONT, HERO_SIZE, type HeroPhoto } from "@/features/portraits/heroes";
import { GREY } from "@/features/portraits/panda-photo";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

import { GLIDE, Glide, Laid } from "./glide";
import { Outline, Patches } from "./head";
import { Marks, Patch } from "./patch";
import { ShareFace } from "./share-face";

const WHITE = { color: ON_PHOTO.ink } as const;
/** How close each look at a single eye is. */
const NEAR = [3.1, 1.7] as const;
const LAST_LOOK = NEAR.length;
/** A second tap on 下一题 is not an answer to what comes up in its place. */
const SETTLE = 350;
const LOOK_WORDS = ["一眼就认出来了", "两眼认出来的", "三眼认出来的"] as const;
/** The foot of a photo that ends above the foot of the screen fades out over this much. */
const EDGE = 180;
/** The foot of the letters is a little below the top of the head. */
const FOOT = CROWN + 48;

const heroName = (name: string, width: number) => nameSize(name, width * 0.94, width * 0.45);

interface Size {
  width: number;
  height: number;
}

/** Four meet in the middle of the screen; fewer lie one above the other. */
function cellAt(index: number, count: number, { width, height }: Size): Rect {
  if (count < 4) return { left: 0, top: (index * height) / count, width, height: height / count };
  return { left: ((index % 2) * width) / 2, top: (Math.floor(index / 2) * height) / 2, width: width / 2, height: height / 2 };
}

/** One of the photos, or of the pairs of eye patches, to choose from. The right one grows until it is all there is. */
function Cell({ kind, shown: { panda, photo }, index, count, size, whole, state, onPress, onGone }: {
  kind: FaceQuestion["kind"];
  shown: Shown;
  index: number;
  count: number;
  size: Size;
  /** Where the photo lies once it is all there is. */
  whole: Rect;
  state: "open" | "out" | "right" | "rest";
  onPress: () => void;
  onGone: () => void;
}) {
  const right = state === "right";
  const out = state === "out";
  const patches = kind === "match" && !right;
  const white = patches && (index % 2 === 0) === index < 2;
  const cell = right ? { left: 0, top: 0, ...size } : cellAt(index, count, size);
  const rect = right ? whole : kind === "angle" ? eyesIn(photo, cell.width, cell.height, 0.74) : headIn(photo, cell.width, cell.height);
  const high = index < count / 2;
  const ink = white ? BLACK : ON_PHOTO.ink;
  return (
    <Glide rect={cell} hidden={state === "rest" || right} style={{ zIndex: right ? 1 : 0, backgroundColor: white ? ROOM.white : BLACK, isolation: out && GREY ? "isolate" : undefined }}>
      <Pressable
        role="button"
        disabled={state !== "open"}
        accessibilityLabel={out ? `不是这个，是${panda.name}` : `第 ${index + 1} ${kind === "match" ? "对眼圈" : "张熊猫照片"}`}
        onPress={onPress}
        className="flex-1 active:opacity-80"
      >
        {patches ? (
          <View className="flex-1 items-center justify-center" style={{ [high ? "paddingBottom" : "paddingTop"]: cell.height * 0.16, opacity: out ? 0.35 : 1 }}>
            <Patches photo={photo} size={Math.min(cell.width, cell.height) * 0.86} color={ink} />
          </View>
        ) : <Laid slug={panda.slug} photo={photo} rect={rect} onGone={onGone} />}
      </Pressable>
      {/* Straight on the photo: a view in between would keep the colour from being taken out of it. */}
      {out && !patches ? <View className="pointer-events-none" style={[StyleSheet.absoluteFill, { backgroundColor: ASK.out }]} /> : null}
      {out && !patches && GREY ? <View className="pointer-events-none" style={[StyleSheet.absoluteFill, { backgroundColor: BLACK, mixBlendMode: "saturation" }]} /> : null}
      {out ? (
        <Animated.View entering={ZoomIn.duration(220)} className="pointer-events-none" style={{ position: "absolute", left: 6, right: 6, top: high ? "20%" : "72%" }}>
          <Text role="none" variant="heading" numberOfLines={1} adjustsFontSizeToFit className="text-center" style={{ color: ink }}>{panda.name}</Text>
        </Animated.View>
      ) : null}
    </Glide>
  );
}

/** A face, or a pair of eye patches, held in the middle to be compared with the ones around it. */
function Held({ kind, shown: { panda, photo }, side, onGone }: { kind: FaceQuestion["kind"]; shown: Shown; side: number; onGone: () => void }) {
  const line = kind === "line";
  const rect = headIn(photo, side, side);
  const box = boxIn(photo, rect);
  const label = line ? "一对眼圈" : kind === "grow" ? "它小时候" : kind === "mom" ? panda.name : "一张熊猫照片";
  return (
    <View accessible accessibilityLabel={label} className="items-center justify-center overflow-hidden rounded-pill" style={{ width: side, height: side, borderWidth: line ? 0 : 7, borderColor: BLACK, backgroundColor: line ? ROOM.white : BLACK }}>
      {line ? <Patches photo={photo} size={side * 0.84} color={BLACK} /> : (
        <View style={{ position: "absolute", left: -7, top: -7, width: side, height: side }}>
          <Laid slug={panda.slug} photo={photo} rect={rect} onGone={onGone} />
          {kind === "angle" ? <View style={{ position: "absolute", left: box.left, top: box.top }}><Outline photo={photo} size={box.width} /></View> : null}
        </View>
      )}
    </View>
  );
}

/** What is asked, where the photos meet. */
function Asked({ question, wrong, size, today, onGone }: { question: FaceQuestion; wrong: readonly Shown["panda"][]; size: Size; today: number; onGone: () => void }) {
  const { kind, answer, beside, options } = question;
  const { ask, lead } = faceWords(question, today, "zh");
  const last = wrong.at(-1);
  const count = options.length;
  const middle = count === 3 ? size.height / 3 : size.height / 2;
  const held = kind === "match" || kind === "line" ? answer : beside;
  const side = Math.min(size.width * 0.56, size.height * 0.27);
  const around = { position: "absolute", left: 0, right: 0, top: middle - size.height / 2, height: size.height, alignItems: "center", justifyContent: "center" } as const;
  if (held) {
    return (
      <Animated.View exiting={ZoomOut.duration(260)} className="pointer-events-none" style={[around, { zIndex: 2 }]}>
        <Held kind={kind} shown={held} side={side} onGone={onGone} />
        <Patch flat shaken={wrong.length} style={{ marginTop: -side * 0.17, paddingHorizontal: 26, paddingTop: 9, paddingBottom: 11, maxWidth: size.width }}>
          <Text variant="title" accessibilityRole="header" aria-level={1} accessibilityLabel={ask} numberOfLines={1} adjustsFontSizeToFit style={WHITE}>{last ? `那是${last.name}${kind === "match" ? "的" : ""}，再看看` : ask}</Text>
        </Patch>
      </Animated.View>
    );
  }
  const { name } = answer.panda;
  const big = nameSize(name, size.width * 0.56, 64);
  const again = last ? `那是${last.name}，再看看` : null;
  return (
    <View className="pointer-events-none" style={[around, { zIndex: 2 }]}>
      <Patch shaken={wrong.length} style={{ paddingHorizontal: 40, paddingTop: 25, paddingBottom: 29, maxWidth: size.width * 0.94 }}>
        {kind === "clue" ? (
          <>
            <View className="items-center">
              {faceClues(answer.panda, today, "zh").map((clue, index) => <Text key={clue} variant="figure" className="text-center" style={{ color: index === 0 ? PINK.flat : ON_PHOTO.ink }}>{clue}</Text>)}
            </View>
            <Text accessibilityRole="header" aria-level={1} accessibilityLabel={ask} className="pt-0.5 font-strong" style={WHITE}>{again ?? lead}</Text>
          </>
        ) : (
          <>
            <Text className="font-strong" style={WHITE}>{again ?? lead}</Text>
            <Text variant="display" accessibilityRole="header" aria-level={1} accessibilityLabel={ask} numberOfLines={1} style={[WHITE, { fontSize: big, lineHeight: big * 1.16 }]}>{name}</Text>
          </>
        )}
      </Patch>
    </View>
  );
}

/** Four names at the foot of one large photo. */
function Names({ ask, hint, options, wrong, onChoose, onFarther }: { ask: string; hint: string; options: readonly Shown[]; wrong: readonly Shown["panda"][]; onChoose: (shown: Shown) => void; onFarther?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View exiting={FadeOut.duration(180)} className="absolute inset-x-0 bottom-0 pt-24" style={{ zIndex: 2, paddingBottom: insets.bottom + 10, backgroundImage: ASK.foot }}>
      <View className="px-gutter">
        <Text variant="display" accessibilityRole="header" style={WHITE}>{ask}</Text>
        <View className="min-h-12 flex-row items-center justify-between gap-3">
          <Text accessibilityLiveRegion="polite" className="min-w-0 shrink" style={WHITE}>{hint}</Text>
          {onFarther ? <Pressable role="button" onPress={onFarther} className="min-h-12 justify-center active:opacity-60"><Text className="font-strong" style={WHITE}>看远一点</Text></Pressable> : null}
        </View>
      </View>
      <View className="flex-row flex-wrap" style={{ borderTopWidth: 1.5, borderColor: ASK.line }}>
        {options.map((shown, index) => {
          const out = wrong.includes(shown.panda);
          return (
            <Pressable
              key={shown.panda.id}
              role="button"
              disabled={out}
              accessibilityLabel={out ? `不是${shown.panda.name}` : shown.panda.name}
              onPress={() => onChoose(shown)}
              className="items-center justify-center px-2 active:opacity-50"
              style={{ width: "50%", height: 84, borderColor: ASK.line, borderRightWidth: index % 2 === 0 ? 1.5 : 0, borderTopWidth: index > 1 ? 1.5 : 0 }}
            >
              <Text role="none" variant="heading" numberOfLines={1} adjustsFontSizeToFit className={cn(out && "line-through")} style={{ color: ON_PHOTO.ink, opacity: out ? 0.4 : 1 }}>{shown.panda.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

/** Its name, large and behind its head where the photo allows that, and what there is to say of it. */
function Told({ question, hero, title, fact, rect, size, seen, label, onNext, onShare }: { question: FaceQuestion; hero: HeroPhoto | undefined; title: string | null; fact: string; rect: Rect; size: Size; seen: ReadonlySet<string>; label: string; onNext: () => void; onShare: () => void }) {
  const insets = useSafeAreaInsets();
  const { panda, photo } = question.answer;
  const scale = rect.width / HERO_SIZE.width;
  const big = heroName(panda.name, size.width);
  const under = nameSize(panda.name, size.width - 44, 76);
  const box = boxIn(photo, rect);
  const photos = photosOf(panda);
  const found = photos.filter((one) => seen.has(photoId(panda, one))).length;
  const name = (letters: number, centred: boolean) => <Text variant="display" accessibilityRole="header" numberOfLines={1} className={cn(centred && "text-center")} style={[WHITE, { fontSize: letters, lineHeight: letters * 1.2 }]}>{panda.name}</Text>;
  return (
    <View className="pointer-events-box-none overflow-hidden" style={[StyleSheet.absoluteFill, { zIndex: 3 }]}>
      {hero ? (
        <>
          <Animated.View entering={FadeInDown.delay(GLIDE).duration(460)} style={{ position: "absolute", left: 0, right: 0, top: rect.top + FOOT * scale - big * 0.98 }}>{name(big, true)}</Animated.View>
          <Animated.View aria-hidden entering={FadeIn.delay(GLIDE - 40).duration(40)} style={{ position: "absolute", left: rect.left, top: rect.top, width: rect.width, height: HERO_FRONT * scale }}>
            <Image source={hero.front} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
          </Animated.View>
        </>
      ) : null}
      {photo.eyes ? <View aria-hidden style={{ position: "absolute", left: box.left, top: box.top }}><Outline photo={photo} size={box.width} wait={GLIDE} /></View> : null}
      {rect.top + rect.height < size.height ? <View aria-hidden style={{ position: "absolute", left: 0, right: 0, top: rect.top + rect.height - EDGE, height: EDGE + 2, backgroundImage: ASK.edge }} /> : null}
      <Animated.View aria-hidden entering={FadeIn.delay(300).duration(400)} className="pointer-events-none" style={[StyleSheet.absoluteFill, { backgroundImage: ASK.told }]} />
      <Animated.View entering={FadeInDown.delay(GLIDE - 100).duration(400)} className="absolute inset-x-0 bottom-0 px-gutter" style={{ paddingBottom: Math.max(insets.bottom, 14) + 12 }}>
        {hero ? null : name(under, false)}
        {title ? <Text variant="title" style={WHITE}>{title}</Text> : null}
        <Pressable role="link" accessibilityLabel={`${panda.name}的故事`} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} className="min-h-11 flex-row items-center gap-1 self-start active:opacity-60">
          <Text className="min-w-0 shrink" style={WHITE}>{fact || "看看它的故事"}</Text>
          <Icon name="go" size={20} color={ON_PHOTO.ink} />
        </Pressable>
        <View className="flex-row items-center gap-1 pt-2">
          <View className="flex-1"><Words main wide label={label} onPress={onNext} /></View>
          <OnPhoto value><IconButton icon="send" label="发给朋友猜" onPress={onShare} /></OnPhoto>
        </View>
        <View className="min-h-11 flex-row items-center justify-between gap-4">
          <Text variant="label" numberOfLines={1} className="min-w-0 shrink" style={[WHITE, { opacity: 0.75 }]}>{`照片 ${photo.by}`}</Text>
          <Pressable role="link" onPress={() => router.push({ pathname: "/angles/[slug]", params: { slug: panda.slug } })} className="min-h-11 justify-center active:opacity-60">
            <Text variant="label" style={WHITE}>{`认出 ${found} / ${photos.length} 个角度`}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

export interface Found {
  question: FaceQuestion;
  /** It took more than one try. */
  missed: boolean;
}

/** One question over the whole screen, from asking to the panda behind it. */
export function Question({ question, step, steps, size, seen, onFound, onNext, onSkip, onLeave }: { question: FaceQuestion; step: number; steps: number; size: Size; seen: ReadonlySet<string>; onFound: (found: Found) => void; onNext: () => void; onSkip: () => void; onLeave: () => void }) {
  const { kind, answer, options } = question;
  const { panda, photo } = answer;
  const insets = useSafeAreaInsets();
  const today = visitorDay(useNow());
  const [wrong, setWrong] = useState<readonly Shown["panda"][]>([]);
  const [told, setTold] = useState(false);
  const [look, setLook] = useState(kind === "eye" ? 0 : LAST_LOOK);
  const [gone, setGone] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE);
    return () => clearTimeout(timer);
  }, []);
  const { ask, fact } = faceWords(question, today, "zh");
  const single = kind === "eye" || kind === "name";
  const hero = photo.file === null ? HEROES[panda.slug] : undefined;
  const full = headIn(photo, size.width, size.height);
  // Its eyes stay above the words, and its name below the line at the top.
  const nameTop = full.top + (FOOT * full.width) / HERO_SIZE.width - heroName(panda.name, size.width);
  const whole = eyesAbove(photo, full, size.height - insets.bottom - (hero ? 220 : 290), hero ? Math.max(0, nameTop - insets.top - 56) : size.height * 0.16);
  const near = look < LAST_LOOK ? eyeIn(photo, size.width, size.height, NEAR[look]!, 0.33) : eyesAbove(photo, full, size.height - insets.bottom - 330, size.height * 0.16);
  const last = wrong.at(-1);

  function choose(shown: Shown) {
    if (shown.panda.id === panda.id) {
      successHaptic();
      setTold(true);
      return onFound({ question, missed: wrong.length > 0 });
    }
    selectionHaptic();
    setWrong([...wrong, shown.panda]);
    setLook(Math.min(LAST_LOOK, look + 1));
  }

  return (
    <View className="flex-1 overflow-hidden" style={{ backgroundColor: BLACK, pointerEvents: settled ? "auto" : "none" }}>
      {single ? (
        <View accessible={!told} accessibilityLabel={told ? undefined : "一张熊猫照片"} style={StyleSheet.absoluteFill}>
          <Laid slug={panda.slug} photo={photo} rect={told ? whole : near} onGone={() => setGone(true)} />
        </View>
      ) : options.map((shown, index) => (
        <Cell
          key={photoId(shown.panda, shown.photo)}
          kind={kind}
          shown={shown}
          index={index}
          count={options.length}
          size={size}
          whole={whole}
          state={told ? (shown === answer ? "right" : "rest") : wrong.includes(shown.panda) ? "out" : "open"}
          onPress={() => choose(shown)}
          onGone={() => setGone(true)}
        />
      ))}
      <View aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height: insets.top + 90, zIndex: 1, backgroundImage: kind === "match" && !told ? undefined : ON_PHOTO.head }} />
      {told ? (
        <Told question={question} hero={hero} title={kind === "eye" && wrong.length <= LAST_LOOK ? LOOK_WORDS[look]! : null} fact={fact} rect={whole} size={size} seen={seen} label={step === steps - 1 ? "看看这一轮" : "下一题"} onNext={onNext} onShare={() => setSharing(true)} />
      ) : single ? (
        <Names ask={ask} hint={last ? `不是${last.name}，再看看` : kind === "name" ? "看整张脸，选名字" : ["只有一只眼圈", "这回两只都看得见", "这是整张脸"][look]!} options={options} wrong={wrong} onChoose={choose} onFarther={look < LAST_LOOK ? () => setLook(look + 1) : undefined} />
      ) : <Asked question={question} wrong={wrong} size={size} today={today} onGone={() => setGone(true)} />}
      <View className="pointer-events-box-none absolute inset-x-0 flex-row items-center justify-between pr-5 pl-2" style={{ top: insets.top + 8, zIndex: 4 }}>
        <IconButton icon="close" label="不玩了" color={kind === "match" && !told ? BLACK : ON_PHOTO.ink} onPress={onLeave} />
        <Marks step={step} steps={steps} />
      </View>
      {gone && !told ? (
        <View className="absolute inset-x-0 bottom-0 gap-3 px-gutter pt-5" style={{ zIndex: 5, paddingBottom: insets.bottom + 18, backgroundColor: BLACK }}>
          <Text style={WHITE}>有张照片没读出来。</Text>
          <Words main wide label="换一题" onPress={onSkip} />
        </View>
      ) : null}
      {sharing ? <ShareFace panda={panda} photo={photo} ground={HEROES[panda.slug]?.ground ?? BLACK} looks={kind === "eye" && wrong.length <= LAST_LOOK ? look + 1 : null} onClose={() => setSharing(false)} /> : null}
    </View>
  );
}
