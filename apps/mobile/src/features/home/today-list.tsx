import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";

import { Line } from "@/components/line";
import { Title } from "@/components/words";
import { localToday } from "@/features/engagement/seen";
import { learningText } from "@/features/learning/catalog";
import { learningQueryOptions } from "@/features/learning/use-catalog";
import { visibleMemories } from "@/features/on-this-day/on-this-day";
import { sentenceOn } from "@/features/on-this-day/range";
import { useMemories } from "@/features/on-this-day/use-memories";
import { PandaHead } from "@/features/portraits/panda-picture";
import { type Panda, birthdaysOn } from "@/features/roster/roster";

const BIRTHDAYS = 3;

/** What there is today that was not there yesterday. */
export function Today({ roster, now }: { roster: readonly Panda[]; now: Date }) {
  const { memories } = useMemories();
  const { data: catalog } = useQuery(learningQueryOptions());
  const today = localToday(now);
  const birthdays = birthdaysOn(roster, now).slice(0, BIRTHDAYS);
  const memory = visibleMemories(memories ?? []).find(({ subject }) => !birthdays.some(({ panda }) => panda.slug === subject.slug));
  const articles = catalog?.articles ?? [];
  const article = articles[Math.floor(Date.parse(today) / 86_400_000) % Math.max(1, articles.length)];
  return (
    <View className="px-gutter pt-9">
      <Title className="pb-2">今天看点什么</Title>
      {birthdays.map(({ panda, age }, index) => (
        <Line key={panda.id} first={index === 0} label={`${panda.name}今天满 ${age} 岁`} detail={panda.home ? `住在${panda.home.name}` : null} href={{ pathname: "/pandas/[slug]", params: { slug: panda.slug } }}>
          <PandaHead slug={panda.slug} size={48} />
        </Line>
      ))}
      {memory ? <Line icon="day" first={birthdays.length === 0} label={`那年今天，${memory.subject.name}`} detail={sentenceOn(memory, today, today)} href="/on-this-day" /> : null}
      {article ? <Line icon="paper" first={birthdays.length === 0 && !memory} label={learningText(article.title)} detail={learningText(article.dek)} href={{ pathname: "/learn/articles/[slug]", params: { slug: article.slug } }} /> : null}
      {memory ? null : <Line icon="day" label="快到的日子" detail="往年的这几天，熊猫们有过什么事" href="/on-this-day" />}
      <Line icon="book" label="认识大熊猫" detail="黑眼圈、竹子，还有怎么认脸" href="/learn" />
      <Line icon="sound" label="听熊猫叫" detail="轻轻的叫声，还有啃竹子的声音" href="/sounds" />
    </View>
  );
}
