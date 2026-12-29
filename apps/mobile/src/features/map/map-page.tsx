import { useQuery } from "@tanstack/react-query";
import { localTime } from "@zhipanda/my-panda";
import type { EarthPoint } from "@zhipanda/world-map";
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton, OnPhoto, useTabBarRoom } from "@/components/page";
import { TabsRow } from "@/components/tabs-row";
import { Text, TextClassContext } from "@/components/ui/text";
import { MAP } from "@/design/colors";
import { useMyPanda } from "@/features/my-panda/store";
import type { Panda } from "@/features/roster/roster";
import { whereAmI } from "@/lib/where-am-i";

import { CHINA, FAR, WORLD, around, closeTo, spotOf } from "./camera";
import { CARD, Cards, type CardsHandle, HomeCard, MoveCard } from "./cards";
import { type MapHome, byDistance, eatingLine, mapHomes } from "./homes";
import { HomesList } from "./homes-list";
import type { Group } from "./marks";
import { type Move, movesQueryOptions } from "./moves";
import { PandaMap } from "./panda-map";
import { TimeSlider } from "./time-slider";
import { useCamera } from "./use-camera";

const HOUR = 3_600_000;
const BEIJING = "Asia/Shanghai";
const SEEN = [{ value: "homes", label: "它们的家" }, { value: "moves", label: "谁搬家了" }] as const;
type Seen = (typeof SEEN)[number]["value"];

/** The words at the top and the cards at the foot, and the least room between them and a face. */
const HEAD = 180;
const FOOT = CARD.height + 104;
/** The large title and three signs do not fit on one line of a phone as small as this. */
const NARROW = 380;

const openHome = ({ home, pandas }: MapHome) =>
  router.push(home.venue ? { pathname: "/institutions/[slug]", params: { slug: home.venue, site: home.slug } } : { pathname: "/pandas/[slug]", params: { slug: pandas[0]!.slug } });

/** Where they live and who has moved, on the earth as it lies in the sun at that hour. */
export function MapPage({ roster, clock }: { roster: readonly Panda[]; clock: Date }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const tabBar = useTabBarRoom();
  const focused = useIsFocused();
  const mine = useMyPanda()?.panda?.slug;
  const stage = { width, height, top: insets.top + HEAD, bottom: height - tabBar - FOOT };

  const [seen, setSeen] = useState<Seen>("homes");
  const [ahead, setAhead] = useState(0);
  const [you, setYou] = useState<EarthPoint | null>(null);
  const [asking, setAsking] = useState<"no" | "asked" | "refused" | "not found">("no");
  const question = useRef(0);
  const [listing, setListing] = useState(false);
  const all = mapHomes(roster, mine);
  const homes = byDistance(all, you, mine);
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = homes.find(({ slug }) => slug === picked) ?? homes[0]!;
  const { data: moved, isError } = useQuery(movesQueryOptions());
  const moves = moved?.moves ?? [];
  const [turn, setTurn] = useState(0);

  const camera = useCamera(chosen.home.abroad ? closeTo({ ...chosen, abroad: true }, all) : CHINA, stage);
  const cards = useRef<CardsHandle>(null);
  const now = new Date(clock.getTime() + ahead * HOUR);

  const lookAtHome = (home: MapHome) => camera.flyTo(closeTo({ ...home, abroad: home.home.abroad }, all));
  const lookAtMove = ({ from, to }: Move) => camera.flyTo(from ? around([from, to], stage, 620) : { ...to, k: 300 });
  // Whoever goes on to look at something else is not fetched back by a late answer.
  const stopAsking = () => {
    question.current += 1;
    setAsking("no");
  };
  const pickHome = (home: MapHome, animated = true) => {
    stopAsking();
    setPicked(home.slug);
    cards.current?.show(homes.indexOf(home), animated);
    lookAtHome(home);
  };
  const pickMove = (index: number, animated = true) => {
    setTurn(index);
    cards.current?.show(index, animated);
    lookAtMove(moves[index]!);
  };
  const pressMark = ({ places, chosen: on }: Group<MapHome>) => {
    if (places.length > 1) {
      const close = around(places, stage, 1500);
      return camera.flyTo({ ...close, k: Math.max(close.k, camera.goal.k * 1.6) });
    }
    if (on && camera.goal.k > FAR) openHome(places[0]!);
    else pickHome(places[0]!);
  };
  const change = (next: Seen) => {
    stopAsking();
    setSeen(next);
    if (next === "homes") lookAtHome(chosen);
    else if (moves[turn]) lookAtMove(moves[turn]);
  };
  const findMe = async () => {
    if (you) return setYou(null);
    stopAsking();
    const thisOne = question.current;
    setAsking("asked");
    const found = await whereAmI();
    if (question.current !== thisOne) return;
    if (typeof found === "string") return setAsking(found);
    setAsking("no");
    setYou(found);
    setSeen("homes");
    const nearest = byDistance(all, found, mine)[0]!;
    setPicked(nearest.slug);
    cards.current?.show(0, false);
    camera.flyTo({ ...around([spotOf(found), nearest], stage, 480) });
  };

  // The row of cards starts anew when its cards do, at the one that is chosen.
  const at = seen === "homes" ? homes.indexOf(chosen) : turn;
  const order = homes[0]!.slug;
  useEffect(() => {
    cards.current?.show(at, false);
    // Only when the row is another one: while it stays, it is where the fan has pulled it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, order, listing]);

  if (listing) {
    return (
      <HomesList
        homes={homes}
        now={now}
        you={you}
        onClose={() => setListing(false)}
        onPick={(home) => {
          setListing(false);
          setSeen("homes");
          pickHome(home, false);
        }}
      />
    );
  }
  const time = localTime(now, BEIJING);
  const line = asking === "asked" ? "正在看你在哪里。"
    : asking === "refused" ? "没拿到你的位置。要用的话，在手机设置里允许吱熊猫看大概位置。"
    : asking === "not found" ? "手机没找到你在哪里，过会儿再试试。"
    : seen === "homes" ? eatingLine(homes, now, ahead > 0)
    : moved ? `${moved.thisYear ? "今年" : "这一年"}有 ${moves.reduce((sum, { pandas }) => sum + pandas.length, 0)} 只搬了家。`
    : isError ? "搬家的记录暂时没读出来。" : "正在问谁搬了家。";
  return (
    <OnPhoto value>
      <TextClassContext value="text-white">
        <View className="flex-1" style={{ backgroundColor: MAP.sea }}>
          {focused ? <StatusBar style="light" /> : null}
          <PandaMap
            camera={camera}
            stage={stage}
            now={now}
            you={you}
            shown={seen === "homes" ? { kind: "homes", homes, chosen: chosen.slug, onPress: pressMark } : { kind: "moves", moves, chosen: turn, onPress: pickMove }}
          />
          <View className="absolute inset-x-0 px-gutter" style={{ top: insets.top + 6, pointerEvents: "box-none" }}>
            <View className="-mr-3 flex-row items-center justify-between" style={{ pointerEvents: "box-none" }}>
              <Text variant={width < NARROW ? "heading" : "display"} accessibilityRole="header">熊猫在哪里</Text>
              <View className="flex-row">
                <IconButton icon="globe" label={camera.goal.k > FAR ? "看全世界" : "回到中国"} onPress={() => camera.flyTo(camera.goal.k > FAR ? WORLD : CHINA)} />
                <IconButton icon="here" label="从我的位置数起" on={you !== null} onPress={() => void findMe()} />
                <IconButton icon="list" label="排成一列" onPress={() => setListing(true)} />
              </View>
            </View>
            <Text accessibilityLiveRegion="polite" className="pt-0.5 pb-2.5 tabular-nums" style={{ pointerEvents: "none" }}>{line}</Text>
            <TabsRow label="看什么" value={seen} options={SEEN} onChange={change} />
          </View>
          <View className="absolute inset-x-0" style={{ bottom: tabBar + 12, pointerEvents: "box-none" }}>
            <View className="w-full max-w-120 flex-row items-center gap-3.5 self-center px-gutter pb-1.5">
              <Pressable role="button" disabled={ahead === 0} accessibilityLabel={ahead ? `${time}，回到现在` : `现在是北京时间 ${time}`} onPress={() => setAhead(0)} className="min-w-19 active:opacity-60">
                <Text variant="title" className="tabular-nums">{time}</Text>
                <Text variant="label">{ahead ? "回到现在" : "北京时间"}</Text>
              </Pressable>
              <TimeSlider value={ahead} said={ahead ? `${ahead} 小时以后，北京时间 ${time}` : "现在"} onChange={setAhead} />
            </View>
            {seen === "homes" ? (
              <Cards key={order} ref={cards} label="它们的家" items={homes} keyOf={({ slug }) => slug} width={width} onRest={(index) => homes[index] !== chosen && pickHome(homes[index]!)}>
                {(home) => <HomeCard home={home} now={now} you={you} onPress={() => (home === chosen ? openHome(home) : pickHome(home))} />}
              </Cards>
            ) : (
              <Cards key="moves" ref={cards} label="谁搬家了" items={moves} keyOf={({ key }) => key} width={width} onRest={(index) => index !== turn && pickMove(index)}>
                {(move, index) => <MoveCard move={move} onPress={() => (index === turn && move.pandas.length === 1 ? router.push({ pathname: "/pandas/[slug]", params: { slug: move.pandas[0]!.slug } }) : pickMove(index))} />}
              </Cards>
            )}
          </View>
        </View>
      </TextClassContext>
    </OnPhoto>
  );
}
