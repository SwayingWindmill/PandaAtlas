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
import { Names } from "@/features/pandas/names";
import { aboutOf, pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { Shelf } from "@/features/portraits/shelf";
import { type Panda, ageOf, byAge, byHome, hasPicture, rosterQueryOptions } from "@/features/roster/roster";

const WAYS = [
  { value: "age", label: "按年纪" },
  { value: "home", label: "按住处" },
  { value: "known", label: "认识的" },
  { value: "followed", label: "关注的" },
] as const;
type Way = (typeof WAYS)[number]["value"];

const open = ({ slug }: { slug: string }) => router.push({ pathname: "/pandas/[slug]", params: { slug } });

function Group({ pandas, now, home = false }: { pandas: readonly Panda[]; now: Date; home?: boolean }) {
  const sitting = pandas.filter(hasPicture);
  const named = pandas.filter((panda) => !hasPicture(panda));
  return (
    <>
      <View className="-mx-gutter">
        <Shelf pandas={sitting.map((panda) => ({ id: panda.id, slug: panda.slug, name: panda.name, detail: ageOf(panda, now) ?? "生年不详" }))} onPress={open} />
      </View>
      {named.length > 0 ? (
        <View className="pb-4">
          {home ? null : <Title className="pt-6 pb-3">{`还有 ${named.length} 只`}</Title>}
          <Names pandas={home ? named.map((panda) => ({ ...panda, home: null })) : named} />
        </View>
      ) : null}
    </>
  );
}

export default function PandasScreen() {
  const now = useNow();
  const [way, setWay] = useState<Way>("age");
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const known = useKnownFaces();
  const followed = useFollowed();
  const { data: index } = useQuery(pandaIndexQueryOptions());

  function list(pandas: readonly Panda[]) {
    if (way === "age") return <Group pandas={byAge(pandas)} now={now} />;
    if (way === "home") {
      return byHome(pandas).map((group) => (
        <View key={group.home.slug} className="pb-4">
          <Title icon="pin" className="pb-3">{group.home.name}</Title>
          <Group pandas={byAge(group.pandas)} now={now} home />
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
      return (
        <>
          {living.length > 0 ? <Group pandas={living} now={now} /> : null}
          {others.length > 0 ? <Names pandas={others.map((panda) => ({ id: panda.id, slug: panda.slug, name: panda.name, about: aboutOf(panda) }))} /> : null}
        </>
      );
    }
    return way === "known" ? (
      <Note action="去认脸" onAction={() => router.navigate("/faces")}>还没有。认出一只，它就坐到这里来。</Note>
    ) : (
      <Note action="看看所有熊猫" onAction={() => setWay("age")}>还没有。在一只熊猫的页面点「关注」，它有消息会告诉你。</Note>
    );
  }

  return (
    <Page tab title="熊猫" signs={<IconButton icon="find" label="找熊猫" href="/search" />}>
      <TabsRow label="怎么排" value={way} options={WAYS} onChange={setWay} />
      <View className="pt-5">
        {roster ? list(roster) : isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">熊猫正在过来</Text>}
      </View>
    </Page>
  );
}
