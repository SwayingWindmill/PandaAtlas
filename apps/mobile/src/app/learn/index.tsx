import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Nook } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { Part, Words } from "@/components/words";
import { askStatusQueryOptions } from "@/features/ask/ask";
import { shuffled } from "@/features/faces/round";
import { type CatalogArticle, learningText } from "@/features/learning/catalog";
import { learningQueryOptions } from "@/features/learning/use-catalog";
import { PandaBust } from "@/features/portraits/panda-picture";
import { PICTURES } from "@/features/portraits/pictures";
import { useAccount } from "@/features/session/account";
import { cn } from "@/lib/utils";

/**
 * A panda beside each article, no two the same: one the article shows, or any other. The photos of the articles
 * themselves stand on Wikimedia, which many fans in China cannot reach.
 */
function besides(articles: readonly CatalogArticle[]): (string | undefined)[] {
  const free = new Set(shuffled(Object.keys(PICTURES), "articles"));
  return articles.map((article) => {
    const slug = article.images.flatMap(({ pandaSlug }) => pandaSlug ?? []).find((panda) => free.has(panda)) ?? [...free][0];
    if (slug) free.delete(slug);
    return slug;
  });
}

const PICTURE = 92;

function Lead({ article, slug, first }: { article: CatalogArticle; slug: string | undefined; first: boolean }) {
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
      </View>
      {slug ? <Nook className="self-start" style={{ width: PICTURE, height: PICTURE }}><PandaBust slug={slug} width={PICTURE} tall={PICTURE} /></Nook> : null}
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
  const pandas = besides(catalog?.articles ?? []);
  return (
    <Page title="认识大熊猫">
      {!catalog && isError ? <LoadFailed message="文章暂时没读出来。" onRetry={() => void refetch()} /> : null}
      {!catalog && !isError ? <Text variant="headline">正在翻书</Text> : null}
      <AskWords />
      {catalog?.articles.map((article, index) => <Lead key={article.slug} article={article} slug={pandas[index]} first={index === 0} />)}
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
