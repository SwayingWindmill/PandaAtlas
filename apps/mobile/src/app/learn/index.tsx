import { skipToken, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Part, Words } from "@/components/words";
import { askStatusQueryOptions } from "@/features/ask/ask";
import { shuffled } from "@/features/faces/round";
import { type CatalogArticle, learningText } from "@/features/learning/catalog";
import { learningQueryOptions } from "@/features/learning/use-catalog";
import { type PandaListItem, pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { PhotoFrame } from "@/features/portraits/panda-photo";
import { useAccount } from "@/features/session/account";
import { coverCreditQueryKey } from "@/lib/covers";
import { cn } from "@/lib/utils";

type Beside = Pick<PandaListItem, "id" | "name">;

/**
 * A panda beside each article, no two the same: one the article shows, or any other. The photos of the articles
 * themselves stand on Wikimedia, which many fans in China cannot reach.
 */
function besides(articles: readonly CatalogArticle[], pandas: readonly PandaListItem[]): (Beside | undefined)[] {
  const free = new Map(shuffled(pandas.filter(({ alive, hasFullBleedCover }) => alive && hasFullBleedCover), "articles").map((panda) => [panda.slug, panda]));
  return articles.map((article) => {
    const slug = article.images.flatMap(({ pandaSlug }) => pandaSlug ?? []).find((panda) => free.has(panda)) ?? [...free.keys()][0];
    const panda = slug === undefined ? undefined : free.get(slug);
    if (slug) free.delete(slug);
    return panda;
  });
}

const PICTURE = 104;

function Lead({ article, panda, first }: { article: CatalogArticle; panda: Beside | undefined; first: boolean }) {
  const { data: credit } = useQuery<string | null>({ queryKey: coverCreditQueryKey(panda?.id ?? ""), queryFn: skipToken });
  const title = learningText(article.title);
  return (
    <Pressable
      role="link"
      accessibilityLabel={title}
      onPress={() => router.push({ pathname: "/learn/articles/[slug]", params: { slug: article.slug } })}
      className={cn("flex-row gap-4 py-4 active:opacity-60", !first && "border-t border-line")}
    >
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="headline">{title}</Text>
        <Text variant="footnote" numberOfLines={2} className="text-soft">{learningText(article.dek)}</Text>
        {panda && credit ? <Text variant="label" numberOfLines={1} className="text-soft">{`图中是${panda.name}，照片 ${credit}`}</Text> : null}
      </View>
      {panda ? <PhotoFrame id={panda.id} name={panda.name} width={PICTURE} ratio={1} /> : null}
    </Pressable>
  );
}

/** Asking is open only to a signed-in fan, and only while the API has it switched on. */
function AskWords() {
  const { accountId } = useAccount();
  const { data } = useQuery({ ...askStatusQueryOptions(accountId ?? ""), enabled: accountId !== null });
  return data?.enabled ? <Words main wide label="问一个问题" href="/learn/ask" /> : null;
}

export default function LearnScreen() {
  const { data: catalog, isError, refetch } = useQuery(learningQueryOptions());
  const { data: index } = useQuery(pandaIndexQueryOptions());
  const pandas = besides(catalog?.articles ?? [], index ?? []);
  return (
    <Page title="认识大熊猫">
      {!catalog && isError ? <LoadFailed message="文章暂时没读出来。" onRetry={() => void refetch()} /> : null}
      {!catalog && !isError ? <Text variant="headline">正在翻书</Text> : null}
      <AskWords />
      {catalog?.articles.map((article, at) => <Lead key={article.slug} article={article} panda={pandas[at]} first={at === 0} />)}
      {catalog && catalog.terms.length > 0 ? (
        <Part title="这些词是什么意思">
          <View className="flex-row flex-wrap gap-x-6">
            {catalog.terms.map((term) => (
              <Words key={term.slug} label={learningText(term.term)} href={{ pathname: "/learn/terms/[slug]", params: { slug: term.slug } }} />
            ))}
          </View>
        </Part>
      ) : null}
    </Page>
  );
}
