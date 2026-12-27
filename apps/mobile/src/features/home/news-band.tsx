import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable } from "react-native";

import { Icon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { Band, Title } from "@/components/words";
import { newsQueryOptions } from "@/features/news/load";
import { isAbout, isHappening, isRecent } from "@/features/news/news";
import { NewsLead, NewsRow } from "@/features/news/told";

const ROWS = 3;

/** What happened to pandas lately, what still goes on first. The fan's own panda has its news on the cover. */
export function NewsBand({ mine, today }: { mine: string | undefined; today: string }) {
  const { data } = useQuery(newsQueryOptions());
  const recent = (data ?? []).filter((news) => isRecent(news, today) && !(mine && isAbout(news, mine)));
  const news = [...recent.filter((one) => isHappening(one, today)), ...recent.filter((one) => !isHappening(one, today))];
  if (news.length === 0) return null;
  const lead = news.find(({ photos }) => photos.length > 0);
  return (
    <Band>
      <Title className="pb-4">熊猫近况</Title>
      {lead ? <NewsLead key={lead.id} news={lead} today={today} /> : null}
      {news.filter((one) => one !== lead).slice(0, ROWS).map((one) => <NewsRow key={one.id} news={one} today={today} />)}
      <Pressable role="link" accessibilityLabel="看全部近况" onPress={() => router.push("/news")} className="min-h-12 flex-row items-center gap-1 self-start pt-1 active:opacity-60">
        <Text variant="headline">看全部近况</Text>
        <Icon name="go" size={22} />
      </Pressable>
    </Band>
  );
}
