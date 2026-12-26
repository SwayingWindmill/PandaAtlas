import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { useNow } from "@/features/my-panda/store";
import { PandaPicture } from "@/features/portraits/panda-picture";
import { clockLine } from "@/features/roster/places";
import { type HomeGroup, byAge, byHome, hasPicture, rosterQueryOptions } from "@/features/roster/roster";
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
const SITTING = 3;

function Way({ icon, label, said, onPress }: { icon: IconName; label: string; said: string; onPress: () => void }) {
  return (
    <Pressable role="link" accessibilityLabel={said} onPress={onPress} className="min-h-12 flex-row items-center gap-1.5 active:opacity-60">
      <Icon name={icon} size={22} />
      <Text variant="footnote" className="font-strong">{label}</Text>
    </Pressable>
  );
}

function Place({ group: { home, pandas }, now }: { group: HomeGroup; now: Date }) {
  const sitting = byAge(pandas.filter(hasPicture)).slice(0, SITTING);
  // Every home in China has the same clock, which stands once at the top.
  const line = [home.abroad && home.timeZone ? clockLine(now.getTime(), home.timeZone) : null, `${pandas.length} 只熊猫`].filter(Boolean).join("，");
  const ways = (
    <>
      {home.stream ? <Way icon="live" label="看直播" said={`看${home.name}的直播`} onPress={() => void WebBrowser.openBrowserAsync(home.stream!)} /> : null}
      <Way icon="pin" label="怎么去" said={`怎么去${home.name}`} onPress={() => showOnMap(home.name, home)} />
    </>
  );
  return (
    <View className="-mx-gutter border-t border-line px-gutter pt-5">
      <View className="flex-row items-center justify-between gap-4" style={{ paddingBottom: sitting.length > 0 ? 0 : 20 }}>
        <Pressable
          role="link"
          disabled={!home.venue}
          accessibilityLabel={`${home.name}，${line}`}
          onPress={() => home.venue && router.push({ pathname: "/institutions/[slug]", params: { slug: home.venue } })}
          className="min-w-0 flex-1 active:opacity-70"
        >
          <Text variant="title">{home.name}</Text>
          <Text variant="footnote" className="text-soft tabular-nums">{line}</Text>
        </Pressable>
        {sitting.length > 0 ? null : <View>{ways}</View>}
      </View>
      {sitting.length > 0 ? (
        <View className="flex-row items-end justify-between pb-3" style={{ minHeight: 116 }}>
          <View className="flex-row items-end gap-1">
            {sitting.map((panda) => (
              <Pressable key={panda.id} role="link" accessibilityLabel={panda.name} onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })} className="active:opacity-70">
                <PandaPicture slug={panda.slug} height={94} />
              </Pressable>
            ))}
          </View>
          <View>{ways}</View>
        </View>
      ) : null}
    </View>
  );
}

export default function PlacesScreen() {
  const now = useNow();
  const [where, setWhere] = useState<Where>("all");
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  return (
    <Page tab title="去看它">
      <TabsRow label="哪里的" value={where} options={WHERE} onChange={setWhere} />
      {where === "abroad" ? null : <Text className="pt-3 tabular-nums">{`国内 ${clockLine(now.getTime(), "Asia/Shanghai")}`}</Text>}
      <View className="pt-4">
        {roster ? (
          byHome(roster).filter(IS[where]).map((group) => <Place key={group.home.slug} group={group} now={now} />)
        ) : isError ? (
          <LoadFailed message="熊猫的家暂时没读出来。" onRetry={() => void refetch()} />
        ) : (
          <Text variant="headline">正在问它们都住哪</Text>
        )}
      </View>
    </Page>
  );
}
