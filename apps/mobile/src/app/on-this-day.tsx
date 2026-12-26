import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Nook } from "@/components/scene";
import { Sources } from "@/components/sources";
import { Text } from "@/components/ui/text";
import { localToday, shortDay } from "@/features/engagement/seen";
import { PandaPicture } from "@/features/portraits/panda-picture";
import type { Evidence } from "@/features/on-this-day/life-event";
import { type Memory, visibleMemories } from "@/features/on-this-day/on-this-day";
import { comingDays, sentenceOn } from "@/features/on-this-day/range";
import { useMemories } from "@/features/on-this-day/use-memories";
import { hasPicture } from "@/features/roster/roster";

function MemoryLine({ memory, day }: { memory: Memory; day: string }) {
  const text = sentenceOn(memory, day, localToday());
  const { kind, slug, name } = memory.subject;
  return (
    <Pressable
      role="link"
      disabled={!slug}
      accessibilityLabel={`${name}，${text}`}
      onPress={() => slug && router.push(kind === "panda" ? { pathname: "/pandas/[slug]", params: { slug } } : { pathname: "/institutions/[slug]", params: { slug } })}
      className="flex-row items-end gap-4 border-t border-line py-3.5 active:opacity-60"
    >
      <View className="min-w-0 flex-1 self-center">
        <Text variant="headline">{name}</Text>
        <Text className="text-soft">{text}</Text>
      </View>
      {kind === "panda" && slug && hasPicture({ slug }) ? <Nook floor={14} className="items-center justify-end pb-1.5" style={{ width: 84, height: 88 }}><PandaPicture slug={slug} height={70} /></Nook> : null}
    </Pressable>
  );
}

/** The memories of one day, and once under them all who wrote them down. */
function Day({ date, memories, sources }: { date: string; memories: readonly Memory[]; sources: ReadonlyMap<string, Evidence> }) {
  const told = memories.flatMap(({ key }) => {
    const source = sources.get(key);
    return source?.publisher && source.url ? [{ name: source.publisher, url: source.url }] : [];
  });
  return (
    <>
      {memories.map((memory) => <MemoryLine key={memory.key} memory={memory} day={date} />)}
      <Sources sources={[...new Map(told.map((source) => [source.url, source])).values()]} />
    </>
  );
}

/** What happened to pandas on this day of other years, and on the days that follow. */
export default function OnThisDayScreen() {
  const { days, sources, failed, reload } = useMemories(comingDays, "coming");
  const [today, ...later] = (days ?? []).map((day) => ({ date: day.date, memories: visibleMemories(day.memories) }));
  const coming = later.filter((day) => day.memories.length > 0);
  return (
    <Page title={today?.memories.length === 0 ? "快到的日子" : "那年今天"}>
      {failed ? <LoadFailed message="往年的事暂时没翻出来。" onRetry={reload} /> : null}
      {!days && !failed ? <Text variant="headline">正在翻往年的事</Text> : null}
      {today && today.memories.length > 0 ? <Day date={today.date} memories={today.memories} sources={sources} /> : null}
      {today && today.memories.length === 0 ? <Text>{coming.length > 0 ? "往年的这几天，它们有过这些事。" : "往年的这几天没有记下什么事。"}</Text> : null}
      {coming.map((day) => (
        <View key={day.date} className="pt-6">
          <Text variant="title" className="pb-3 tabular-nums">
            {shortDay(day.date)}
          </Text>
          <Day date={day.date} memories={day.memories} sources={sources} />
        </View>
      ))}
    </Page>
  );
}
