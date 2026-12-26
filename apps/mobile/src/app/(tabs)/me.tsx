import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Title, Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { FaceWall } from "@/features/faces/face-wall";
import { useKnownFaces } from "@/features/faces/known";
import { useMyPanda } from "@/features/my-panda/store";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { PhotoCredit, PhotoFrame } from "@/features/portraits/panda-photo";
import { PhotoWall } from "@/features/portraits/photo-wall";
import { hasPicture, rosterQueryOptions } from "@/features/roster/roster";
import { useSession } from "@/features/session/session";
import { useMyRecords } from "@/features/visits/my-records";

function Figure({ icon, value, words }: { icon: IconName; value: number | null; words: string }) {
  return (
    <View className="flex-1" accessible accessibilityLabel={value === null ? `${words}，还没读出来` : `${words} ${value}`}>
      <View className="flex-row items-center gap-2">
        <Icon name={icon} size={28} />
        <Text variant="display" role="none" className="tabular-nums">{value ?? "…"}</Text>
      </View>
      <Text variant="footnote" className="text-soft">{words}</Text>
    </View>
  );
}

/** The fan's own panda, on its photo. */
function Mine({ id, name }: { id: string; name: string }) {
  return (
    <Pressable role="link" accessibilityLabel={`我的熊猫，${name}`} onPress={() => router.push("/choose")} className="active:opacity-80">
      <PhotoFrame id={id} name={name} ratio={1.36} radius={26} words>
        <View className="flex-row items-end justify-between px-5 pb-4">
          <View className="min-w-0 flex-1">
            <Text variant="footnote" style={{ color: ON_PHOTO.ink }}>我的熊猫</Text>
            <Text variant="display" role="none" numberOfLines={1} style={{ color: ON_PHOTO.ink }}>{name}</Text>
            <PhotoCredit id={id} />
          </View>
          <Text className="pb-1 font-strong" style={{ color: ON_PHOTO.ink }}>换一只</Text>
        </View>
      </PhotoFrame>
    </Pressable>
  );
}

export default function MeScreen() {
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  // Those that died since were met all the same.
  const { data: index } = useQuery(pandaIndexQueryOptions());
  const { state } = useSession();
  const known = useKnownFaces();
  const mine = useMyPanda()?.panda;
  const { visits, seen, failed, whole, reload } = useMyRecords();
  const count = (ids: readonly string[] | undefined) => (ids && whole ? new Set(ids).size : null);
  const pictured = roster?.filter(hasPicture) ?? [];
  const remembered = (known ?? []).toReversed().flatMap((id) => pictured.find((panda) => panda.id === id) ?? []);
  const unknown = pictured.length - remembered.length;
  const met = [...new Set(seen?.map(({ pandaId }) => pandaId))].flatMap((id) => index?.find((panda) => panda.id === id) ?? []);
  return (
    <Page tab title="我的" signs={<><IconButton icon="bell" label="通知" href="/notifications" /><IconButton icon="gear" label="账号和设置" href="/settings" /></>}>
      {mine ? <Mine id={mine.id} name={mine.name} /> : null}
      <View className={mine ? "flex-row pt-6" : "flex-row"}>
        <Figure icon="eyes" value={roster && known ? remembered.length : null} words="认识的" />
        <Figure icon="paw" value={count(seen?.map(({ pandaId }) => pandaId))} words="见过面的" />
        <Figure icon="pin" value={count(visits?.map(({ placeId }) => placeId))} words="去过的地方" />
      </View>
      {failed ? <View className="pt-6"><LoadFailed message={whole ? "刚才没读到新的，见过面的和去过的地方可能不是最新的。" : "见过面的和去过的地方暂时没读出来。"} onRetry={reload} /></View> : null}
      <Title className="pt-9 pb-4">记住的脸</Title>
      {roster && known ? (
        remembered.length > 0 ? <FaceWall remembered={remembered} unknown={unknown} /> : <Text className="pb-5 text-soft">看一张脸，说出它是谁。认对了，就收在这里。</Text>
      ) : isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : null}
      {unknown > 0 ? <Words main wide label={remembered.length > 0 ? "接着认" : "去认第一只"} onPress={() => router.navigate("/faces")} /> : null}
      {met.length > 0 ? (
        <>
          <Title className="pt-9 pb-4">见过面的</Title>
          <PhotoWall across={3} pandas={met.map(({ id, slug, name }) => ({ id, slug, name }))} />
        </>
      ) : null}
      <View className="pt-7">
        {mine ? null : <Line first icon="panda" label="挑一只做你的熊猫" href="/choose" />}
        <Line first={!!mine} icon="ticket" label="我去过的地方" detail="哪天去的，见到了谁" href="/visits" />
        {state.status === "signedOut" ? <Line icon="key" label="登录" detail="换了手机，关注的熊猫和去过的地方也还在" href="/sign-in" /> : null}
        <Line icon="gear" label="账号和设置" detail="通知、隐私，写信给我们" href="/settings" />
      </View>
    </Page>
  );
}
