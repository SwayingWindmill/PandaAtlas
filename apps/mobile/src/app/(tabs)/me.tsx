import { useQuery } from "@tanstack/react-query";
import { canBeAsked } from "@zhipanda/my-panda/questions";
import { router } from "expo-router";
import { Pressable, View, useWindowDimensions } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Title, Words } from "@/components/words";
import { PINK } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { KnownFaces } from "@/features/faces/face-wall";
import { useFaceMemory } from "@/features/faces/known";
import type { MyPanda } from "@/features/my-panda/my-panda";
import { useMyPanda } from "@/features/my-panda/store";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { PAGE_WIDTH, nameSize } from "@/features/portraits/cover";
import { Round } from "@/features/portraits/panda-photo";
import { PhotoWall } from "@/features/portraits/photo-wall";
import { rosterQueryOptions } from "@/features/roster/roster";
import { useSession } from "@/features/session/session";
import { useMyRecords } from "@/features/visits/my-records";
import { HAS_WIDGETS } from "@/features/widgets/tiles";

function Figure({ value, words }: { value: number | null; words: string }) {
  return (
    <View className="flex-1" accessible accessibilityLabel={value === null ? `${words}，还没读出来` : `${words} ${value}`}>
      <Text variant="display" role="none" className="tabular-nums">{value ?? "…"}</Text>
      <Text variant="footnote" className="text-soft">{words}</Text>
    </View>
  );
}

/** The fan's own panda. */
function Mine({ panda }: { panda: MyPanda }) {
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * GUTTER;
  const face = width * 0.34;
  // What is left beside the face, between the margins.
  const size = nameSize(panda.name, width - face - 64, 48);
  return (
    <Pressable role="link" accessibilityLabel={`我的熊猫，${panda.name}`} onPress={() => router.push("/choose")} className="flex-row items-center gap-5 px-5 py-6 active:opacity-85" style={{ backgroundColor: PINK.flat, backgroundImage: PINK.lit, borderRadius: 36, borderCurve: "continuous" }}>
      <Round panda={panda} size={face} />
      <View className="min-w-0 flex-1">
        <Text style={{ color: PINK.ink }}>我的熊猫</Text>
        <Text role="none" numberOfLines={1} className="font-display" style={{ color: PINK.ink, fontSize: size, lineHeight: size * 1.2 }}>{panda.name}</Text>
        <Text className="pt-1 font-strong underline" style={{ color: PINK.ink }}>换一只</Text>
      </View>
    </Pressable>
  );
}

export default function MeScreen() {
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  // Those that died since were met all the same.
  const { data: index } = useQuery(pandaIndexQueryOptions());
  const { state } = useSession();
  const { width } = useWindowDimensions();
  const faces = useFaceMemory();
  const mine = useMyPanda()?.panda;
  const { visits, seen, failed, whole, reload } = useMyRecords();
  const count = (ids: readonly string[] | undefined) => (ids && whole ? new Set(ids).size : null);
  const pictured = roster?.filter(canBeAsked) ?? [];
  const remembered = [...(faces?.known ?? [])].reverse().flatMap((id) => pictured.find((panda) => panda.id === id) ?? []);
  const unknown = pictured.length - remembered.length;
  const met = [...new Set(seen?.map(({ pandaId }) => pandaId))].flatMap((id) => index?.find((panda) => panda.id === id) ?? []);
  return (
    <Page tab title="我的" signs={<><IconButton icon="bell" label="通知" href="/notifications" /><IconButton icon="gear" label="账号和设置" href="/settings" /></>}>
      {mine ? <Mine panda={mine} /> : null}
      <View className={mine ? "flex-row pt-6" : "flex-row"}>
        <Figure value={roster && faces ? remembered.length : null} words="认识的" />
        <Figure value={count(seen?.map(({ pandaId }) => pandaId))} words="见过面的" />
        <Figure value={count(visits?.map(({ placeId }) => placeId))} words="去过的地方" />
      </View>
      {failed ? <View className="pt-6"><LoadFailed message={whole ? "刚才没读到新的，见过面的和去过的地方可能不是最新的。" : "见过面的和去过的地方暂时没读出来。"} onRetry={reload} /></View> : null}
      <Title className="pt-9 pb-4">记住的脸</Title>
      {roster && faces ? (
        remembered.length > 0 ? <View className="-mx-gutter pb-6"><KnownFaces known={remembered} unknown={unknown} width={Math.min(width, PAGE_WIDTH)} /></View> : <Text className="pb-5 text-soft">一次就认对的脸，都收在这里。</Text>
      ) : isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : null}
      {unknown > 0 ? <Words main wide label={remembered.length > 0 ? "接着认" : "去认第一只"} onPress={() => router.push("/guess")} /> : null}
      {met.length > 0 ? (
        <>
          <Title className="pt-9 pb-4">见过面的</Title>
          <PhotoWall across={3} pandas={met.map(({ id, slug, name }) => ({ id, slug, name }))} />
        </>
      ) : null}
      <View className="pt-7">
        {mine ? null : <Line first icon="panda" label="挑一只做你的熊猫" href="/choose" />}
        {HAS_WIDGETS ? <Line first={!!mine} icon="day" label="把它放到桌面" said="把熊猫放到手机桌面" detail="不用打开，就看得到它在做什么" href="/widgets" /> : null}
        <Line first={!!mine && !HAS_WIDGETS} icon="ticket" label="我去过的地方" detail="哪天去的，见到了谁" href="/visits" />
        {state.status === "signedOut" ? <Line icon="key" label="登录" detail="换了手机，关注的熊猫和去过的地方也还在" href="/sign-in" /> : null}
        <Line icon="gear" label="账号和设置" detail="通知、隐私，写信给我们" href="/settings" />
      </View>
    </Page>
  );
}
