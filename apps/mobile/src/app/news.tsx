import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { useFollowed } from "@/features/engagement/favorites";
import { useMyPanda, useToday } from "@/features/my-panda/store";
import { newsQueryOptions } from "@/features/news/load";
import { type News, isHappening } from "@/features/news/news";
import { NewsRow } from "@/features/news/told";

const WHOSE = [
  { value: "all", label: "全部" },
  { value: "followed", label: "我关注的" },
] as const;

function Part({ title, news, today }: { title: string; news: readonly News[]; today: string }) {
  if (news.length === 0) return null;
  return (
    <View className="pt-6">
      <Text variant="headline" accessibilityRole="header" className="pb-1 font-display">{title}</Text>
      {news.map((one) => <NewsRow key={one.id} news={one} today={today} source />)}
    </View>
  );
}

/** All that is known to have happened to pandas lately. */
export default function NewsScreen() {
  const today = useToday();
  const [whose, setWhose] = useState<(typeof WHOSE)[number]["value"]>("all");
  const { data, isError, refetch } = useQuery(newsQueryOptions());
  const { ids, failed, reload } = useFollowed();
  const mine = useMyPanda()?.panda?.id;

  function list(all: readonly News[]) {
    const everyone = whose === "all";
    if (!everyone && failed) return <LoadFailed message="你关注的熊猫暂时没读出来。" onRetry={reload} />;
    if (!everyone && !ids) return <Text variant="headline" className="pt-6">正在读你关注的熊猫</Text>;
    const news = everyone ? all : all.filter(({ pandas }) => pandas.some(({ id }) => id === mine || ids?.has(id)));
    if (news.length === 0) return <Text variant="headline" className="pt-6">{everyone ? "最近还没有消息。" : "你关注的熊猫最近没有消息。"}</Text>;
    return (
      <>
        <Part title="正在发生" news={news.filter((one) => isHappening(one, today))} today={today} />
        <Part title="最近" news={news.filter((one) => !isHappening(one, today))} today={today} />
      </>
    );
  }

  return (
    <Page title="近况">
      <TabsRow label="看谁的" value={whose} options={WHOSE} onChange={setWhose} />
      {data ? list(data) : isError ? <LoadFailed message="熊猫的近况暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline" className="pt-6">正在读熊猫的近况</Text>}
    </Page>
  );
}
