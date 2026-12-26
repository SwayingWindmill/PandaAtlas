import { useQuery } from "@tanstack/react-query";
import { type Href, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HILL_INK } from "@/design/hill-light";
import { HILL_TYPE } from "@/design/hill-type";
import { track } from "@/features/analytics/analytics";
import { chooseMyPanda, useMyPanda } from "@/features/my-panda/store";
import { pandaIndexQueryOptions, searchPandas } from "@/features/pandas/pandas";
import { selectionHaptic, successHaptic, tapHaptic } from "@/lib/haptics";
import { useBackToClose } from "@/lib/use-back-to-close";

import { FrontHill } from "./front-hill";
import { HillsView } from "./hills-view";
import { rememberFace, useKnownFaces } from "./known";
import type { Sitter } from "./land";
import { Press, PressWords } from "./press";
import { FADED_AT, Reading } from "./reading";
import { Roll } from "./roll";
import { sittersQueryOptions } from "./sitters";
import { Sky, useOutlook, useSkyInk } from "./sky";
import type { StoryLinks } from "./story-page";
import { FindIcon, OrderIcon } from "./tool-icons";
import { Tour, type TourHooks } from "./tour";

const FOUND_ELSEWHERE = 4;
const NOBODY: readonly string[] = [];

const HOOKS: TourHooks = {
  met: ({ slug }) => track("panda_view", { slug, source: "hills" }),
  chose: chooseMyPanda,
  learned: (panda) => void rememberFace(panda.id),
  feel: (what) => (what === "right" ? successHaptic() : what === "wrong" ? selectionHaptic() : tapHaptic()),
};

/** The name to look for, and the pandas by that name who have no place on the hills. */
function Finder({ tour, query, ink, onOpen }: { tour: Tour; query: string; ink: string; onOpen: (slug: string) => void }) {
  const { data: pandas = [] } = useQuery(pandaIndexQueryOptions());
  const found = query.trim() ? searchPandas(pandas, query) : [];
  const seated = new Set(tour.sitters.map((sitter) => sitter.slug));
  return (
    <>
      <TextInput
        autoFocus
        value={query}
        onChangeText={(text) => tour.find(text, new Set(searchPandas(pandas, text).map((panda) => panda.slug)))}
        placeholder="叫什么名字"
        placeholderTextColor={ink}
        accessibilityLabel="按名字找熊猫"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => found[0] && onOpen(found[0].slug)}
        className="outline-none"
        style={[HILL_TYPE.title, styles.field, { color: ink, borderBottomColor: ink }]}
      />
      {found.filter((panda) => !seated.has(panda.slug)).slice(0, FOUND_ELSEWHERE).map((panda) => (
        <PressWords key={panda.slug} role="link" label={panda.name} color={ink} onPress={() => onOpen(panda.slug)} />
      ))}
      {query.trim() && found.length === 0 ? <Text style={[HILL_TYPE.body, { color: ink }]}>没有叫这个名字的</Text> : null}
    </>
  );
}

const MINE_LINKS: readonly { label: string; href: Href }[] = [
  { label: "那年今天", href: "/on-this-day" },
  { label: "听熊猫叫", href: "/sounds" },
  { label: "认识大熊猫", href: "/learn" },
  { label: "我去过的地方", href: "/visits" },
  { label: "账号和设置", href: "/settings" },
];

function linksOf(panda: Sitter, mine: boolean): StoryLinks {
  const stream = panda.home?.stream;
  return [
    ...(stream ? [{ label: "看直播", onPress: () => void WebBrowser.openBrowserAsync(stream) }] : []),
    ...(mine ? MINE_LINKS.map(({ label, href }) => ({ label, onPress: () => router.push(href) })) : []),
  ];
}

function Hills({ sitters, mine, asked }: { sitters: readonly Sitter[]; mine: number; asked: number }) {
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const known = useKnownFaces() ?? NOBODY;
  const [tour] = useState(() => new Tour(sitters, mine, still, HOOKS));
  const state = useSyncExternalStore(tour.subscribe, tour.read, tour.read);
  const [scrolled, setScrolled] = useState({ reading: -1, y: 0 });
  const [height, setHeight] = useState(844);
  const [broken, setBroken] = useState(false);
  const ink = useSkyInk(tour.scene);
  const ground = useOutlook(tour.scene, (outlook) => outlook.front);
  const { stage, reading, ready, tag } = state;

  useEffect(() => tour.setKnown(known), [tour, known]);
  useEffect(() => tour.leave, [tour]);
  // Another page, or a link from outside, asks for a panda while the hills are already here.
  const answer = useEffectEvent(() => {
    router.setParams({ panda: undefined });
    tour.open(asked);
  });
  useEffect(() => {
    if (ready && asked >= 0) answer();
  }, [ready, asked]);
  useBackToClose(stage.kind === "one" || stage.kind === "look" || stage.kind === "seek" || stage.kind === "found", tour.back);

  function openSlug(slug: string) {
    const panda = sitters.findIndex((sitter) => sitter.slug === slug);
    if (panda >= 0) tour.visit(panda);
    else router.push({ pathname: "/pandas/[slug]", params: { slug } });
  }

  const front = sitters[reading];
  const everyone = sitters.map((_, index) => index);
  return (
    <View style={styles.screen} onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}>
      <StatusBar style={ink === HILL_INK.light ? "light" : "dark"} />
      <HillsView scene={tour.scene} sitters={sitters} bottomInset={insets.bottom} onReady={() => tour.begin(asked)} onBroken={() => {
        setBroken(true);
        tour.begin(asked);
      }} onTap={tour.tap} />
      {ready && (stage.kind === "pick" || stage.kind === "all") ? (
        <Roll sitters={sitters} who={state.who ?? everyone} ink={ink} ground={ground} top={insets.top} shown={broken} onOpen={tour.visit} />
      ) : null}
      {front ? (
        <Reading
          key={front.slug}
          scene={tour.scene}
          panda={front}
          height={height}
          bottom={insets.bottom}
          onScrolled={(y) => setScrolled({ reading, y })}
          onTap={tour.tap}
          onOpen={openSlug}
          more={linksOf(front, stage.kind === "mine")}
        />
      ) : null}
      {/* Over the page a panda's story is read on, so what the sky offers can be pressed. */}
      <Sky tour={tour} plain={broken} state={state} knownCount={known.length} top={insets.top} faded={scrolled.reading === reading ? scrolled.y / FADED_AT : 0}>
        {stage.kind === "all" && stage.tool === "find" ? <Finder tour={tour} query={state.query} ink={ink} onOpen={openSlug} /> : null}
      </Sky>
      {stage.kind === "all" ? (
        <View style={[styles.tools, { top: insets.top + 14 }]}>
          <Press label={stage.tool === "find" ? "不找了" : "按名字找"} style={styles.tool} onPress={() => tour.toggleTool("find")}>
            <FindIcon color={ink} />
          </Press>
          <Press label="换个坐法" style={styles.tool} onPress={() => tour.toggleTool("order")}>
            <OrderIcon color={ink} />
          </Press>
        </View>
      ) : null}
      {tag ? (
        <Text accessibilityLiveRegion="polite" style={[HILL_TYPE.name, styles.tag, { color: ink, left: Math.max(12, tag.x - 90), top: Math.max(insets.top + 70, tag.top - 34) }]}>
          {tag.text}
        </Text>
      ) : null}
      <FrontHill tour={tour} faces={!broken} state={state} mine={mine} knownCount={known.length} bottom={insets.bottom} />
      {ready ? null : <Waiting />}
    </View>
  );
}

function Waiting() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.waiting]}>
      <Text style={[HILL_TYPE.action, styles.onNight]}>熊猫正在坐好</Text>
    </View>
  );
}

export function HillsScreen() {
  const { panda: asked } = useLocalSearchParams<{ panda?: string }>();
  const stored = useMyPanda();
  const { data: sitters, isError, refetch } = useQuery(sittersQueryOptions());
  if (!sitters && isError) {
    return (
      <View style={[StyleSheet.absoluteFill, styles.waiting]}>
        <Text style={[HILL_TYPE.story, styles.onNight]}>熊猫们暂时没来。</Text>
        <PressWords label="再叫一次" color={HILL_INK.light} onPress={() => void refetch()} />
      </View>
    );
  }
  if (!sitters || !stored) return <Waiting />;
  return (
    <Hills
      key={sitters.map((sitter) => sitter.slug).join()}
      sitters={sitters}
      mine={sitters.findIndex((sitter) => sitter.id === stored.panda?.id)}
      asked={sitters.findIndex((sitter) => sitter.slug === asked)}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: "100%", overflow: "hidden", backgroundColor: "black" },
  field: { borderBottomWidth: 3, paddingVertical: 6, marginRight: 104, height: 62 },
  tools: { position: "absolute", right: 12, flexDirection: "row" },
  tool: { width: 48, height: 48, alignItems: "center" },
  tag: { position: "absolute", minWidth: 180, textAlign: "center", pointerEvents: "none" },
  waiting: { alignItems: "center", justifyContent: "center", backgroundColor: "black" },
  onNight: { color: HILL_INK.light },
});
