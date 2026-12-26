import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Line } from "@/components/line";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { useKnownFaces } from "@/features/faces/known";
import { useMyPanda } from "@/features/my-panda/store";
import { DrawnFace } from "@/features/portraits/drawn-face";
import { hasPicture, rosterQueryOptions } from "@/features/roster/roster";
import { useSession } from "@/features/session/session";
import { useMyRecords } from "@/features/visits/my-records";

const ACROSS = 4;
/** Faces still to be found that are shown: enough to make up the last rows, not a page of blanks. */
const STILL_HIDDEN = 8;

function Figure({ value, words }: { value: number; words: string }) {
  return (
    <View className="flex-1" accessible accessibilityLabel={`${words} ${value}`}>
      <Text variant="display" role="none" className="tabular-nums">{value}</Text>
      <Text variant="footnote" className="text-soft">{words}</Text>
    </View>
  );
}

export default function MeScreen() {
  const { data: roster } = useQuery(rosterQueryOptions());
  const { state } = useSession();
  const known = useKnownFaces() ?? [];
  const mine = useMyPanda()?.panda;
  const { visits = [], seen } = useMyRecords();
  const pictured = roster?.filter(hasPicture) ?? [];
  const remembered = known.flatMap((id) => pictured.find((panda) => panda.id === id) ?? []);
  const unknown = pictured.length - remembered.length;
  const blanks = Math.min(unknown, STILL_HIDDEN - (remembered.length % ACROSS));
  return (
    <Page tab title="我的" signs={<><IconButton icon="bell" label="通知" href="/notifications" /><IconButton icon="gear" label="账号和设置" href="/settings" /></>}>
      <View className="flex-row">
        <Figure value={remembered.length} words="认识的" />
        <Figure value={new Set(seen.map(({ pandaId }) => pandaId)).size} words="见过面的" />
        <Figure value={new Set(visits.map(({ placeId }) => placeId)).size} words="去过的地方" />
      </View>
      <Text variant="title" className="pt-9 pb-4">记住的脸</Text>
      <View className="-mx-2 flex-row flex-wrap">
        {remembered.map((panda) => (
          <Pressable key={panda.id} role="link" accessibilityLabel={panda.name} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} style={{ width: `${100 / ACROSS}%` }} className="items-center gap-1.5 pb-4 active:opacity-70">
            <DrawnFace slug={panda.slug} width={74} />
            <Text variant="footnote" className="font-strong" numberOfLines={1}>{panda.name}</Text>
          </Pressable>
        ))}
        {Array.from({ length: Math.max(0, blanks) }, (_, index) => (
          <Pressable key={index} role="link" accessibilityLabel="还没认出来的，去认脸" onPress={() => router.navigate("/faces")} style={{ width: `${100 / ACROSS}%` }} className="items-center gap-1.5 pb-4 active:opacity-70">
            <DrawnFace width={74} />
          </Pressable>
        ))}
      </View>
      {unknown > 0 ? <Words main label={remembered.length > 0 ? `还有 ${unknown} 只，接着认` : "去认第一只"} onPress={() => router.navigate("/faces")} /> : null}
      <View className="pt-5">
        {mine ? <Line first label="我的熊猫" detail={mine.name} href="/choose" /> : <Line first label="挑一只做你的熊猫" href="/choose" />}
        <Line label="我去过的地方" detail="哪天去的，见到了谁" href="/visits" />
        {state.status === "signedOut" ? <Line label="登录" detail="换了手机，这些也还在" href="/sign-in" /> : null}
        <Line label="账号和设置" detail="通知、隐私，写信给我们" href="/settings" />
      </View>
    </Page>
  );
}
