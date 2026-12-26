import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { Note, Title } from "@/components/words";
import { useFollowed } from "@/features/engagement/favorites";
import { useKnownFaces } from "@/features/faces/known";
import { useNow } from "@/features/my-panda/store";
import { aboutOf, pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { PhotoWall } from "@/features/portraits/photo-wall";
import { type Panda, ageOf, byAge, byHome, rosterQueryOptions } from "@/features/roster/roster";

const WAYS = [
  { value: "age", label: "按年纪" },
  { value: "home", label: "按住处" },
  { value: "known", label: "认识的" },
  { value: "followed", label: "关注的" },
] as const;
type Way = (typeof WAYS)[number]["value"];

/** So many more each time the end of the wall comes near. */
const MORE = 24;
const NEAR = 1200;

const onWall = (panda: Panda, now: Date, homes: boolean) => ({
  id: panda.id,
  slug: panda.slug,
  name: panda.name,
  detail: [ageOf(panda, now), homes ? panda.home?.name : null].filter(Boolean).join("，") || null,
});

export default function PandasScreen() {
  const now = useNow();
  const [way, setWay] = useState<Way>("age");
  const [shown, setShown] = useState(MORE);
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const known = useKnownFaces();
  const followed = useFollowed();
  const { data: index } = useQuery(pandaIndexQueryOptions());

  function list(pandas: readonly Panda[]) {
    if (way === "age") return <PhotoWall whole pandas={byAge(pandas).slice(0, shown).map((panda) => onWall(panda, now, true))} />;
    if (way === "home") {
      return byHome(pandas).map((group) => (
        <View key={group.home.slug} className="pb-4">
          <Title icon="pin" className="pb-3">{group.home.name}</Title>
          <PhotoWall across={3} pandas={byAge(group.pandas).map((panda) => onWall(panda, now, false))} />
        </View>
      ));
    }
    if (way === "followed" && followed.failed) return <LoadFailed message="你关注的熊猫暂时没读出来。" onRetry={followed.reload} />;
    const ids = way === "known" ? known && new Set(known) : followed.ids;
    if (!ids || !index) return <Text variant="headline">熊猫正在过来</Text>;
    const living = byAge(pandas).filter((panda) => ids.has(panda.id));
    // Those that died, or of whom no more is heard, are still this fan's.
    const others = index.filter((panda) => ids.has(panda.id) && !living.some(({ id }) => id === panda.id));
    if (living.length + others.length > 0) {
      return <PhotoWall whole pandas={[...living.map((panda) => onWall(panda, now, true)), ...others.map((panda) => ({ id: panda.id, slug: panda.slug, name: panda.name, detail: aboutOf(panda) }))]} />;
    }
    return way === "known" ? (
      <Note action="去认脸" onAction={() => router.navigate("/faces")}>还没有。认出一只，它就坐到这里来。</Note>
    ) : (
      <Note action="看看所有熊猫" onAction={() => setWay("age")}>还没有。在一只熊猫的页面点「关注」，它有消息会告诉你。</Note>
    );
  }

  return (
    <Page
      tab
      title="熊猫"
      signs={<IconButton icon="find" label="找熊猫" href="/search" />}
      onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
        if (way === "age" && contentOffset.y + layoutMeasurement.height > contentSize.height - NEAR) setShown((count) => Math.min(count + MORE, roster?.length ?? count));
      }}
    >
      <TabsRow label="怎么排" value={way} options={WAYS} onChange={setWay} />
      <View className="pt-5">
        {roster ? list(roster) : isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">熊猫正在过来</Text>}
      </View>
    </Page>
  );
}
