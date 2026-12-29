import { type Feed, clock, minuteIn } from "@zhipanda/my-panda/live";
import * as WebBrowser from "expo-web-browser";
import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton, OnPhoto, useGround } from "@/components/page";
import { Text, TextClassContext } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ON_PHOTO, PINK, seeThrough } from "@/design/colors";
import { NamedHero, PAGE_WIDTH } from "@/features/portraits/cover";
import { HEROES, HERO_SIZE } from "@/features/portraits/heroes";
import { PhotoCredit, Round } from "@/features/portraits/panda-photo";
import type { Panda } from "@/features/roster/roster";
import { selectionHaptic, tapHaptic } from "@/lib/haptics";

import { type Reminded, useReminders } from "./reminders";
import { type Showing, startWords, stateWords } from "./showings";

/** What lies under the chin: whether it is on, a line, the button and who took the photo. */
const WORDS = 196;
/** The faces at the foot, with their times. */
const STRIP = 96;

export interface Cam extends Showing {
  /** The panda that stands for it. */
  face: Panda;
}

export function LiveDot({ size }: { size: number }) {
  return <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: PINK.flat }} />;
}

/** "今晚 20:00 开播", "今晚 23:00 左右开播": a space goes after a number only. */
const opening = (feed: Feed, now: Date) => `${startWords(feed, now)} 开播`.replace("右 ", "右");

const SAID: Record<Reminded, string> = {
  // Android puts such a call off, by an hour at most, unless the fan allows more in its settings.
  set: Platform.OS === "android" ? "开播后手机会叫你，可能晚一会儿。" : "开播时手机会叫你。",
  unset: "不叫你了。",
  refused: "吱熊猫还不能发通知。在手机设置里打开，就能叫你。",
  failed: "没记下来，再试一次。",
  "no phone": "要用手机上的吱熊猫，才能到点叫你。",
};

/** A photo as wide as a phone, fading out to its sides on a wider screen. */
function Middle({ width, across, ground, children }: { width: number; across: number; ground: string; children: ReactNode }) {
  return (
    <View className="self-center" style={{ width: across }}>
      {children}
      {width > across ? <View aria-hidden className="absolute inset-0" style={{ backgroundImage: `linear-gradient(to right, ${ground} 0%, ${seeThrough(ground, 0)} 10%, ${seeThrough(ground, 0)} 90%, ${ground} 100%)` }} /> : null}
    </View>
  );
}

function Slide({ cam, now, width, height, wordsTop }: { cam: Cam; now: Date; width: number; height: number; wordsTop: number }) {
  const { feed, on, face } = cam;
  const hero = HEROES[face.slug]!;
  const { waiting, toggle } = useReminders();
  const [said, setSaid] = useState<Reminded | null>(null);
  const watch = () => void WebBrowser.openBrowserAsync(feed.url);
  const reminded = waiting.has(feed.key);
  const remind = async () => {
    tapHaptic();
    setSaid(await toggle(feed));
  };
  return (
    <View style={{ width, height, backgroundColor: hero.ground }}>
      <Middle width={width} across={Math.min(width, PAGE_WIDTH)} ground={hero.ground}>
        <NamedHero hero={hero} name={feed.word.zh} width={Math.min(width, PAGE_WIDTH)} />
      </Middle>
      <View className="absolute w-full max-w-120 self-center px-gutter" style={{ top: wordsTop }}>
        <View className="flex-row items-center gap-3">
          {on ? <LiveDot size={13} /> : null}
          <Text variant="title" role="none" className="tabular-nums">{on ? "正在直播" : opening(feed, now)}</Text>
        </View>
        <Text className="pt-0.5 tabular-nums">{stateWords(cam, clock(minuteIn(now, feed.timeZone)))}</Text>
        <View className="-mr-2.5 flex-row items-center gap-1 pt-4">
          <View className="flex-1 pr-2">
            {on ? <Words main wide icon="live" label={`去${feed.site.zh}看`} accessibilityLabel={`去${feed.site.zh}看${feed.name.zh}的直播`} onPress={watch} />
              : <Words main wide icon={reminded ? "done" : "bell"} label={reminded ? "到点叫你" : "开播时叫我"} accessibilityLabel={reminded ? `到点叫你，再点一下就不叫了` : `${feed.name.zh}开播时叫我`} onPress={() => void remind()} />}
          </View>
          {!on && feed.replay ? <IconButton icon="live" label="先看白天的录像" onPress={watch} /> : null}
        </View>
        {said ? <Text variant="footnote" accessibilityLiveRegion="polite" className="pt-2">{SAID[said]}</Text> : <PhotoCredit panda={face} who={`${face.name}${feed.sure ? "" : "，镜头里不一定是它"}`} />}
      </View>
    </View>
  );
}

function Face({ cam: { feed, spans, on, face }, chosen, now, onPress }: { cam: Cam; chosen: boolean; now: Date; onPress: () => void }) {
  return (
    <Pressable role="button" aria-pressed={chosen} accessibilityLabel={`${feed.name.zh}，${on ? "正在直播" : opening(feed, now)}`} onPress={onPress} className="flex-1 items-center active:opacity-70">
      <View className="items-center justify-center rounded-pill" style={{ width: 62, height: 62, borderWidth: 3, borderColor: chosen ? ON_PHOTO.ink : "transparent" }}>
        <Round panda={face} size={52} asleep={!on} />
      </View>
      <View className="flex-row items-center gap-1.5 pt-1.5">
        {on ? <LiveDot size={8} /> : null}
        <Text variant="label" className="font-strong tabular-nums">{on ? "现在" : clock(spans[0]![0])}</Text>
      </View>
    </Pressable>
  );
}

/** One camera on each screen, next to each other. */
export function Cams({ cams, now }: { cams: readonly Cam[]; now: Date }) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { width } = window;
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [looked, setLooked] = useState(0);
  // The list may have become shorter since.
  const at = Math.min(looked, cams.length - 1);
  const onLayout = useGround(HEROES[cams[at]!.face.slug]!.ground, true);
  const across = Math.min(width, PAGE_WIDTH);
  const foot = STRIP + Math.max(insets.bottom, 16);
  const chin = (across / HERO_SIZE.width) * HERO_SIZE.height * 0.84;
  // On a short phone the words move up over the chin, but never over the eyes.
  const wordsTop = Math.max(chin * 0.84, Math.min(chin, window.height - foot - WORDS));
  const height = Math.max(window.height, wordsTop + WORDS + foot);
  const show = (feed: Feed) => {
    selectionHaptic();
    pager.current?.scrollTo({ x: cams.findIndex((cam) => cam.feed === feed) * width });
  };
  return (
    <OnPhoto value>
      <TextClassContext value="text-white">
        <View style={{ height }} onLayout={onLayout}>
          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={32}
            onScroll={({ nativeEvent: { contentOffset } }) => setLooked(Math.min(cams.length - 1, Math.max(0, Math.round(contentOffset.x / width))))}
          >
            {cams.map((cam) => <Slide key={cam.feed.key} cam={cam} now={now} width={width} height={height} wordsTop={wordsTop} />)}
          </ScrollView>
          <View role="group" accessibilityLabel="选一路直播" className="absolute w-full max-w-120 flex-row self-center px-2.5" style={{ bottom: Math.max(insets.bottom, 16) }}>
            {cams.map((cam, index) => <Face key={cam.feed.key} cam={cam} chosen={index === at} now={now} onPress={() => show(cam.feed)} />)}
          </View>
        </View>
      </TextClassContext>
    </OnPhoto>
  );
}
