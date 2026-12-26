import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Part, Words } from "@/components/words";
import { askStatusQueryOptions } from "@/features/ask/ask";
import { PICTURES } from "@/features/hills/pictures";
import { type CatalogArticle, learningText } from "@/features/learning/catalog";
import { learningQueryOptions } from "@/features/learning/use-catalog";
import { useAccount } from "@/features/session/account";

/** An article, beside a panda it shows. */
function Lead({ article, slug }: { article: CatalogArticle; slug: string | undefined }) {
  const title = learningText(article.title);
  const picture = slug ? PICTURES[slug] : undefined;
  return (
    <Pressable role="link" accessibilityLabel={title} onPress={() => router.push({ pathname: "/learn/articles/[slug]", params: { slug: article.slug } })} className="pb-10 active:opacity-60">
      {picture ? <Image source={picture.plain} style={{ height: 150 * picture.tall, aspectRatio: picture.shape, marginBottom: 6 }} contentFit="contain" contentPosition="bottom" accessible={false} /> : null}
      <Text variant="title">{title}</Text>
      <Text className="pt-1">{learningText(article.dek)}</Text>
    </Pressable>
  );
}

/** Each article gets a panda from its own photos that no article above it has. */
function withPandas(articles: readonly CatalogArticle[]): { article: CatalogArticle; slug: string | undefined }[] {
  const used = new Set<string>();
  return articles.map((article) => {
    const slug = article.images.flatMap(({ pandaSlug }) => pandaSlug ?? []).find((panda) => PICTURES[panda] && !used.has(panda));
    if (slug) used.add(slug);
    return { article, slug };
  });
}

/** Asking is open only to a signed-in fan, and only while the API has it switched on. */
function AskWords() {
  const { accountId } = useAccount();
  const { data } = useQuery({ ...askStatusQueryOptions(accountId ?? ""), enabled: accountId !== null });
  return data?.enabled ? <Words main label="问一个问题" href="/learn/ask" /> : null;
}

export default function LearnScreen() {
  const { data: catalog, isError, refetch } = useQuery(learningQueryOptions());
  return (
    <Page title="认识大熊猫">
      {!catalog && isError ? <LoadFailed message="文章暂时没读出来。" onRetry={() => void refetch()} /> : null}
      {!catalog && !isError ? <Text variant="headline">正在翻书</Text> : null}
      <AskWords />
      {catalog ? withPandas(catalog.articles).map((lead) => <Lead key={lead.article.slug} {...lead} />) : null}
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
