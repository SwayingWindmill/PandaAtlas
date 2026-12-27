import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { ON_PHOTO } from "@/design/colors";
import { useNow } from "@/features/my-panda/store";
import { PhotoCredit, PhotoFrame, Round } from "@/features/portraits/panda-photo";
import { Near, stepsDown } from "@/features/portraits/photo-wall";
import { clockLine } from "@/features/roster/places";
import { type HomeGroup, type Panda, byAge, byHome, hasFace, rosterQueryOptions } from "@/features/roster/roster";
import { showOnMap } from "@/lib/maps";

const WHERE = [
  { value: "all", label: "全部" },
  { value: "china", label: "国内" },
  { value: "abroad", label: "国外" },
  { value: "live", label: "有直播" },
] as const;
type Where = (typeof WHERE)[number]["value"];
const IS: Record<Where, (group: HomeGroup) => boolean> = {
  all: () => true,
  china: ({ home }) => !home.abroad,
  abroad: ({ home }) => home.abroad,
  live: ({ home }) => home.stream !== null,
};
const SEEN = 4;
const TALL = 420;

function Place({ group: { home, pandas }, now }: { group: HomeGroup; now: Date }) {
  // Photos fit to be shown large come first, then those one can see; the one on the photo is not shown again.
  const fit = (panda: Panda) => 2 * Number(panda.hasFullBleedCover) + Number(hasFace(panda));
  const [face, ...others] = byAge(pandas).sort((a, b) => fit(b) - fit(a));
  if (!face) return null;
  // Every home in China has the same clock, which stands once at the top.
  const line = [home.abroad && home.timeZone ? clockLine(now.getTime(), home.timeZone) : null, `${pandas.length} 只熊猫`].filter(Boolean).join("，");
  const open = (panda: Panda) => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } });
  return (
    <View className="pb-10">
      <Pressable
        role="link"
        accessibilityLabel={`${home.name}，${line}`}
        onPress={() => (home.venue ? router.push({ pathname: "/institutions/[slug]", params: { slug: home.venue } }) : open(face))}
        className="active:opacity-85"
      >
        <PhotoFrame panda={face} ratio={1.22} radius={32} words>
          <View className="px-5 pb-4.5">
            <Text variant="title" role="none" numberOfLines={2} style={{ color: ON_PHOTO.ink }}>{home.name}</Text>
            <Text variant="footnote" className="tabular-nums" style={{ color: ON_PHOTO.ink, opacity: 0.9 }}>{line}</Text>
            <PhotoCredit panda={face} cover />
          </View>
        </PhotoFrame>
      </Pressable>
      <View className="flex-row items-center pt-3">
        <View className="flex-1 flex-row gap-2.5">
          {others.slice(0, SEEN).map((panda) => (
            <Pressable key={panda.id} role="link" accessibilityLabel={panda.name} onPress={() => open(panda)} className="active:opacity-70">
              <Round panda={panda} size={52} />
            </Pressable>
          ))}
        </View>
        {home.stream ? <IconButton icon="live" label={`看${home.name}的直播`} onPress={() => void WebBrowser.openBrowserAsync(home.stream!)} /> : null}
        <IconButton icon="map" label={`怎么去${home.name}`} onPress={() => showOnMap(home.name, home)} />
      </View>
    </View>
  );
}

export default function PlacesScreen() {
  const now = useNow();
  const [where, setWhere] = useState<Where>("all");
  const [steps, setSteps] = useState(0);
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  return (
    <Page tab title="去看它" onScrolled={(y) => setSteps(stepsDown(y))}>
      <TabsRow label="哪里的" value={where} options={WHERE} onChange={setWhere} />
      {where === "abroad" ? null : <Text variant="footnote" className="pt-3 tabular-nums">{`国内 ${clockLine(now.getTime(), "Asia/Shanghai")}`}</Text>}
      <View className="pt-4">
        {roster ? (
          byHome(roster).filter(IS[where]).map((group) => <Near key={group.home.slug} steps={steps} tall={TALL}><Place group={group} now={now} /></Near>)
        ) : isError ? (
          <LoadFailed message="熊猫的家暂时没读出来。" onRetry={() => void refetch()} />
        ) : (
          <Text variant="headline">正在问它们都住哪</Text>
        )}
      </View>
    </Page>
  );
}
