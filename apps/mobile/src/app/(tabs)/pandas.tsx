import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View, useWindowDimensions } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { Note, Title } from "@/components/words";
import { GUTTER } from "@/design/tokens";
import { useFollowed } from "@/features/engagement/favorites";
import { useKnownFaces } from "@/features/faces/known";
import { useNow } from "@/features/my-panda/store";
import { aboutOf, pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { PAGE_WIDTH } from "@/features/portraits/hero";
import { Near, PhotoWall, stepsDown, wallHeight } from "@/features/portraits/photo-wall";
import { type Panda, ageOf, byAge, byHome, rosterQueryOptions } from "@/features/roster/roster";

const WAYS = [
  { value: "age", label: "按年纪" },
  { value: "home", label: "按住处" },
  { value: "known", label: "认识的" },
  { value: "followed", label: "关注的" },
] as const;
type Way = (typeof WAYS)[number]["value"];

const TITLE = 60;

const onWall = (panda: Panda, now: Date, homes: boolean) => ({
  id: panda.id,
  slug: panda.slug,
  name: panda.name,
  detail: [ageOf(panda, now), homes ? panda.home?.name : null].filter(Boolean).join("，") || null,
});

const openPlace = (slug: string | null) => (slug ? () => router.push({ pathname: "/institutions/[slug]", params: { slug } }) : undefined);

export default function PandasScreen() {
  const now = useNow();
  const [way, setWay] = useState<Way>("age");
  const [steps, setSteps] = useState(0);
  const { width } = useWindowDimensions();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const known = useKnownFaces();
  const followed = useFollowed();
  const { data: index } = useQuery(pandaIndexQueryOptions());

  function list(pandas: readonly Panda[]) {
    if (way === "age") return <PhotoWall steps={steps} pandas={byAge(pandas).map((panda) => onWall(panda, now, true))} />;
    if (way === "home") {
      return byHome(pandas).map((group) => (
        <Near key={group.home.slug} steps={steps} tall={TITLE + wallHeight(group.pandas.length, 3, Math.min(width, PAGE_WIDTH) - 2 * GUTTER)}>
          <Title icon="pin" className="pb-3">{group.home.name}</Title>
          <PhotoWall across={3} pandas={byAge(group.pandas).map((panda) => onWall(panda, now, false))} onMore={openPlace(group.home.venue)} />
          <View className="h-4" />
        </Near>
      ));
    }
    if (way === "followed" && followed.failed) return <LoadFailed message="你关注的熊猫暂时没读出来。" onRetry={followed.reload} />;
    const ids = way === "known" ? known && new Set(known) : followed.ids;
    if (!ids || !index) return <Text variant="headline">熊猫正在过来</Text>;
    const living = byAge(pandas).filter((panda) => ids.has(panda.id));
    // Those that died, or of whom no more is heard, are still this fan's.
    const others = index.filter((panda) => ids.has(panda.id) && !living.some(({ id }) => id === panda.id));
    if (living.length + others.length > 0) {
      return <PhotoWall steps={steps} pandas={[...living.map((panda) => onWall(panda, now, true)), ...others.map((panda) => ({ id: panda.id, slug: panda.slug, name: panda.name, detail: aboutOf(panda) }))]} />;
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
      onScroll={({ nativeEvent }) => setSteps(stepsDown(nativeEvent.contentOffset.y))}
    >
      <TabsRow label="怎么排" value={way} options={WAYS} onChange={setWay} />
      <View className="pt-5">
        {roster ? list(roster) : isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">熊猫正在过来</Text>}
      </View>
    </Page>
  );
}
