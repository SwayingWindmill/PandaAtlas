import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Line } from "@/components/line";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Title, Words } from "@/components/words";
import { FaceWall } from "@/features/faces/face-wall";
import { useKnownFaces } from "@/features/faces/known";
import { useMyPanda } from "@/features/my-panda/store";
import { hasPicture, rosterQueryOptions } from "@/features/roster/roster";
import { useSession } from "@/features/session/session";
import { useMyRecords } from "@/features/visits/my-records";

function Figure({ icon, value, words }: { icon: IconName; value: number; words: string }) {
  return (
    <View className="flex-1" accessible accessibilityLabel={`${words} ${value}`}>
      <View className="flex-row items-center gap-2">
        <Icon name={icon} size={28} />
        <Text variant="display" role="none" className="tabular-nums">{value}</Text>
      </View>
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
  const remembered = known.toReversed().flatMap((id) => pictured.find((panda) => panda.id === id) ?? []);
  const unknown = pictured.length - remembered.length;
  return (
    <Page tab title="我的" signs={<><IconButton icon="bell" label="通知" href="/notifications" /><IconButton icon="gear" label="账号和设置" href="/settings" /></>}>
      <View className="flex-row">
        <Figure icon="eyes" value={remembered.length} words="认识的" />
        <Figure icon="paw" value={new Set(seen.map(({ pandaId }) => pandaId)).size} words="见过面的" />
        <Figure icon="pin" value={new Set(visits.map(({ placeId }) => placeId)).size} words="去过的地方" />
      </View>
      <Title className="pt-9 pb-4">记住的脸</Title>
      <FaceWall remembered={remembered} unknown={unknown} />
      {unknown > 0 ? <Words main wide label={remembered.length > 0 ? `还有 ${unknown} 只，接着认` : "去认第一只"} onPress={() => router.navigate("/faces")} /> : null}
      <View className="pt-5">
        {mine ? <Line first icon="panda" label="我的熊猫" detail={mine.name} href="/choose" /> : <Line first icon="panda" label="挑一只做你的熊猫" href="/choose" />}
        <Line icon="ticket" label="我去过的地方" detail="哪天去的，见到了谁" href="/visits" />
        {state.status === "signedOut" ? <Line icon="key" label="登录" detail="换了手机，这些也还在" href="/sign-in" /> : null}
        <Line icon="gear" label="账号和设置" detail="通知、隐私，写信给我们" href="/settings" />
      </View>
    </Page>
  );
}
