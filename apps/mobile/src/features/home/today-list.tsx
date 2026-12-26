import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { Title } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { localToday } from "@/features/engagement/seen";
import { learningText } from "@/features/learning/catalog";
import { learningQueryOptions } from "@/features/learning/use-catalog";
import { type Memory, visibleMemories } from "@/features/on-this-day/on-this-day";
import { sentenceOn } from "@/features/on-this-day/range";
import { useMemories } from "@/features/on-this-day/use-memories";
import { PhotoCredit, PhotoFrame } from "@/features/portraits/panda-photo";
import type { Panda } from "@/features/roster/roster";

/** One thing to read today, over the whole width: on a photo, with its words at the foot. */
function Story({ panda, over, title, said, onPress }: { panda: Pick<Panda, "id" | "name">; over: string; title: string; said: string; onPress: () => void }) {
  return (
    <Pressable role="link" accessibilityLabel={`${over}，${title}`} onPress={onPress} className="px-gutter pb-4 active:opacity-85">
      <PhotoFrame id={panda.id} name={panda.name} ratio={1.06} radius={26} words>
        <View className="px-5 pb-5">
          <Text variant="footnote" className="font-strong" style={{ color: ON_PHOTO.ink, opacity: 0.9 }}>{over}</Text>
          <Text variant="title" role="none" style={{ color: ON_PHOTO.ink }}>{title}</Text>
          <Text variant="footnote" numberOfLines={2} className="pt-1" style={{ color: ON_PHOTO.ink, opacity: 0.86 }}>{said}</Text>
          <PhotoCredit id={panda.id} />
        </View>
      </PhotoFrame>
    </Pressable>
  );
}

function Door({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable role="link" accessibilityLabel={label} onPress={onPress} className="flex-1 justify-between bg-ground active:opacity-70" style={{ minHeight: 104, padding: 16, borderRadius: 22, borderCurve: "continuous" }}>
      <Icon name={icon} size={30} />
      <Text className="font-strong">{label}</Text>
    </Pressable>
  );
}

/** Whose photo stands with a memory: the panda it is about, or one that lives at the place. */
function pictureOf({ subject: { kind, id, slug, name } }: Memory, roster: readonly Panda[]): Pick<Panda, "id" | "name"> | undefined {
  if (kind === "panda") return { id, name };
  const there = roster.filter(({ home }) => home?.slug === slug);
  return there.find(({ hasFullBleedCover }) => hasFullBleedCover) ?? there[0];
}

/** What there is today that was not there yesterday. The photo of `beside` stands with the article, which has none that can be reached. */
export function Today({ roster, beside, now }: { roster: readonly Panda[]; beside: Panda | undefined; now: Date }) {
  const { memories } = useMemories();
  const { data: catalog } = useQuery(learningQueryOptions());
  const today = localToday(now);
  const [remembered] = visibleMemories(memories ?? []).flatMap((memory) => {
    const picture = pictureOf(memory, roster);
    return picture ? [{ memory, picture }] : [];
  });
  const articles = catalog?.articles ?? [];
  const article = articles[Math.floor(Date.parse(today) / 86_400_000) % Math.max(1, articles.length)];
  return (
    <View className="pt-10">
      <Title className="px-gutter pb-4">今天看点什么</Title>
      {remembered ? <Story panda={remembered.picture} over="那年今天" title={remembered.memory.subject.name} said={sentenceOn(remembered.memory, today, today)} onPress={() => router.push("/on-this-day")} /> : null}
      {article && beside ? (
        <Story
          panda={beside}
          over="读一篇"
          title={learningText(article.title)}
          said={learningText(article.dek)}
          onPress={() => router.push({ pathname: "/learn/articles/[slug]", params: { slug: article.slug } })}
        />
      ) : null}
      <View className="flex-row gap-3 px-gutter pt-1">
        <Door icon="sound" label="听熊猫叫" onPress={() => router.push("/sounds")} />
        <Door icon="book" label="熊猫知识" onPress={() => router.push("/learn")} />
        <Door icon="day" label="那年今天" onPress={() => router.push("/on-this-day")} />
      </View>
    </View>
  );
}
