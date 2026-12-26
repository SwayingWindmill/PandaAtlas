import { Image } from "expo-image";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { localToday, shortDay } from "@/features/engagement/seen";
import { PICTURES } from "@/features/hills/pictures";
import type { Evidence } from "@/features/on-this-day/life-event";
import { type Memory, visibleMemories } from "@/features/on-this-day/on-this-day";
import { comingDays, sentenceOn } from "@/features/on-this-day/range";
import { useMemories } from "@/features/on-this-day/use-memories";

function MemoryLine({ memory, day, source }: { memory: Memory; day: string; source?: Evidence }) {
  const text = sentenceOn(memory, day, localToday());
  const { kind, slug, name } = memory.subject;
  const picture = kind === "panda" && slug ? PICTURES[slug] : undefined;
  return (
    <View className="flex-row items-end gap-4 pb-8">
      {picture ? <Image source={picture.plain} style={{ width: 104, height: 122 * picture.tall }} contentFit="contain" contentPosition="bottom" accessible={false} /> : null}
      <View className="min-w-0 flex-1">
        <Pressable
          role="link"
          disabled={!slug}
          accessibilityLabel={`${name}，${text}`}
          onPress={() => slug && router.push(kind === "panda" ? { pathname: "/pandas/[slug]", params: { slug } } : { pathname: "/institutions/[slug]", params: { slug } })}
          className="active:opacity-60"
        >
          <Text variant="title">{name}</Text>
          <Text>{text}</Text>
        </Pressable>
        {source?.publisher && source.url ? (
          <Text role="link" variant="footnote" className="underline" onPress={() => void WebBrowser.openBrowserAsync(source.url)}>
            {source.publisher}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** What happened to pandas on this day of other years, and on the days that follow. */
export default function OnThisDayScreen() {
  const { days, sources, failed, reload } = useMemories(comingDays, "coming");
  const [today, ...later] = (days ?? []).map((day) => ({ date: day.date, memories: visibleMemories(day.memories) }));
  const coming = later.filter((day) => day.memories.length > 0);
  return (
    <Page title="那年今天">
      {failed ? <LoadFailed message="往年的事暂时没翻出来。" onRetry={reload} /> : null}
      {!days && !failed ? <Text variant="headline">正在翻往年的事</Text> : null}
      {today?.memories.map((memory) => <MemoryLine key={memory.key} memory={memory} day={today.date} source={sources.get(memory.key)} />)}
      {today && today.memories.length === 0 ? <Text variant="headline">今天在往年没有记下什么事。</Text> : null}
      {coming.map((day) => (
        <View key={day.date} className="pt-6">
          <Text variant="headline" className="pb-3 tabular-nums">
            {shortDay(day.date)}
          </Text>
          {day.memories.map((memory) => (
            <MemoryLine key={memory.key} memory={memory} day={day.date} source={sources.get(memory.key)} />
          ))}
        </View>
      ))}
    </Page>
  );
}
