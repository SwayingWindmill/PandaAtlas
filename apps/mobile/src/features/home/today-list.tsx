import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { Band, Title } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { localToday } from "@/features/engagement/seen";
import { learningText } from "@/features/learning/catalog";
import { learningQueryOptions } from "@/features/learning/use-catalog";
import { type Memory, visibleMemories } from "@/features/on-this-day/on-this-day";
import { sentenceOn } from "@/features/on-this-day/range";
import { useMemories } from "@/features/on-this-day/use-memories";
import { PhotoCredit, PhotoFrame } from "@/features/portraits/panda-photo";
import type { Shown } from "@/features/portraits/shot";
import type { Panda } from "@/features/roster/roster";
import { freeCoversQueryOptions } from "@/lib/covers";

/** One thing to read today, over the whole width: on a photo, with its words at the foot. Of a `stranger` in the photo it says who that is. Without a photo the words stand alone. */
function Story({ panda, stranger = false, over, title, said, onPress }: { panda?: Shown; stranger?: boolean; over: string; title: string; said: string; onPress: () => void }) {
  return (
    <Pressable role="link" accessibilityLabel={`${over}，${title}`} onPress={onPress} className="pb-4 active:opacity-85">
      {panda ? (
        <PhotoFrame panda={panda} ratio={1.06} radius={32} words>
          <View className="px-5 pb-5">
            <Text variant="footnote" className="font-strong" style={{ color: ON_PHOTO.ink, opacity: 0.9 }}>{over}</Text>
            <Text variant="title" role="none" style={{ color: ON_PHOTO.ink }}>{title}</Text>
            <Text variant="footnote" numberOfLines={2} className="pt-1" style={{ color: ON_PHOTO.ink, opacity: 0.86 }}>{said}</Text>
            {stranger ? <Text variant="label" className="pt-1.5" style={{ color: ON_PHOTO.ink, opacity: 0.75 }}>{`图中是${panda.name}`}</Text> : null}
            <PhotoCredit panda={panda} cover />
          </View>
        </PhotoFrame>
      ) : (
        <View className="bg-ground p-5" style={{ borderRadius: 32, borderCurve: "continuous" }}>
          <Text variant="footnote" className="font-strong text-soft">{over}</Text>
          <Text variant="title" role="none">{title}</Text>
          <Text className="pt-1">{said}</Text>
        </View>
      )}
    </Pressable>
  );
}

function Door({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable role="link" accessibilityLabel={label} onPress={onPress} className="flex-1 justify-between bg-ground active:opacity-70" style={{ minHeight: 104, padding: 16, borderRadius: 26, borderCurve: "continuous" }}>
      <Icon name={icon} size={30} />
      <Text className="font-display">{label}</Text>
    </Pressable>
  );
}

/** Whose photo stands with a memory: the panda it is about, or one that lives at the place. */
function pictureOf({ subject: { kind, id, slug, name } }: Memory, roster: readonly Panda[]): Shown | undefined {
  if (kind === "panda") return slug ? { id, slug, name } : undefined;
  return roster.find(({ home, hasFullBleedCover }) => hasFullBleedCover && home?.slug === slug);
}

/** What there is today that was not there yesterday. The photo of `beside` stands with the article, which has none that can be reached. */
export function Today({ roster, beside, now }: { roster: readonly Panda[]; beside: Panda | undefined; now: Date }) {
  const { memories } = useMemories();
  const { data: catalog } = useQuery(learningQueryOptions());
  const today = localToday(now);
  const told = visibleMemories(memories ?? []).map((memory) => ({ memory, picture: pictureOf(memory, roster) }));
  const { data: free } = useQuery(freeCoversQueryOptions(told.flatMap(({ picture }) => picture?.id ?? [])));
  const isFree = ({ picture }: (typeof told)[number]) => picture !== undefined && free?.includes(picture.id) === true;
  const remembered = free ? told.find(isFree) ?? told[0] : undefined;
  const articles = catalog?.articles ?? [];
  const article = articles[Math.floor(Date.parse(today) / 86_400_000) % Math.max(1, articles.length)];
  return (
    <Band>
      <Title className="pb-5">今天看点什么</Title>
      {remembered ? <Story panda={isFree(remembered) ? remembered.picture : undefined} over="那年今天" title={remembered.memory.subject.name} said={sentenceOn(remembered.memory, today, today)} onPress={() => router.push("/on-this-day")} /> : null}
      {article && beside ? (
        <Story
          panda={beside}
          stranger
          over="读一篇"
          title={learningText(article.title)}
          said={learningText(article.dek)}
          onPress={() => router.push({ pathname: "/learn/articles/[slug]", params: { slug: article.slug } })}
        />
      ) : null}
      <View className="flex-row gap-3 pt-1 pb-3">
        <Door icon="live" label="熊猫直播" onPress={() => router.push("/live")} />
        <Door icon="day" label="那年今天" onPress={() => router.push("/on-this-day")} />
      </View>
      <View className="flex-row gap-3">
        <Door icon="sound" label="听熊猫叫" onPress={() => router.push("/sounds")} />
        <Door icon="book" label="熊猫知识" onPress={() => router.push("/learn")} />
      </View>
    </Band>
  );
}
