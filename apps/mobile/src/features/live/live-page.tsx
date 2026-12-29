import { useQuery } from "@tanstack/react-query";
import { dateLabel } from "@zhipanda/my-panda";
import { CHECKED_ON, CHENGDU_CAMERAS } from "@zhipanda/my-panda/live";
import { useState } from "react";
import { View } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Band, Title } from "@/components/words";
import { useNow } from "@/features/my-panda/store";
import { rosterQueryOptions } from "@/features/roster/roster";
import { useColors } from "@/lib/theme";

import { Cams } from "./cams";
import { LiveDay } from "./live-day";
import { inOrder, showingOf } from "./showings";
import { TellApart } from "./tell-apart";

/** 和花 opens the page of the base itself, so another of its pandas stands for its cameras here. */
const FACE: Readonly<Record<string, string>> = { chengdu: "huanlili" };

/** The official cameras: what is live now, when the others start, and who is in front of them. */
export function LivePage({ asked }: { asked?: string }) {
  const now = useNow();
  const { ground } = useColors();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  // They keep their places while the page is open.
  const [feeds] = useState(() => inOrder(now, asked));
  const showings = feeds.map((feed) => showingOf(feed, now));
  const cams = showings.flatMap((showing) => {
    const face = roster?.find(({ slug }) => slug === (FACE[showing.feed.key] ?? showing.feed.face));
    return face ? [{ ...showing, face }] : [];
  });
  if (!roster || cams.length === 0) {
    return <Page title="熊猫直播">{isError ? <LoadFailed message="直播暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在过去</Text>}</Page>;
  }
  return (
    <Page bands cover={<Cams cams={cams} now={now} />}>
      <LiveDay showings={showings} now={now} />
      <TellApart roster={roster} />
      <Band style={{ backgroundColor: ground }}>
        <Title>成都基地有好几个镜头</Title>
        <Text className="pt-2 pb-4 text-soft">熊猫会换住处，今天哪个镜头里是谁，熊猫频道没有写。</Text>
        <View>
          {CHENGDU_CAMERAS.map(({ url, name, count }, index) => <Line key={url} first={index === 0} label={name.zh} detail={`${count} 个镜头`} url={url} />)}
        </View>
      </Band>
      <Band className="pt-8 pb-0">
        <Text variant="footnote" className="text-soft">{`直播都由各家自己播出。开播时间来自各家官网，${dateLabel(CHECKED_ON, "day", "zh")}核对。圣地亚哥只写了“白天直播”，时间按当地日出日落推算。`}</Text>
      </Band>
    </Page>
  );
}
