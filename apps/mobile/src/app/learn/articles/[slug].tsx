import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Part, Words } from "@/components/words";
import { HillPhoto } from "@/features/hills/hill-photo";
import { type CatalogArticle, type LearningArticleImage, type LearningText, articleHero, entryBySlug, learningText } from "@/features/learning/catalog";
import { Citations } from "@/features/learning/citations";
import { learningQueryOptions } from "@/features/learning/use-catalog";
import { usePageColors } from "@/lib/theme";

const TERM_MARK = /\[\[([a-z0-9]+(?:-[a-z0-9]+)*)\|([^\]]+)\]\]/;

/** A paragraph: `[[slug|word]]` leads to the word's page, and the numbers to where it comes from. */
function Paragraph({ text, refs, numbers }: { text: LearningText; refs: readonly string[]; numbers: ReadonlyMap<string, number> }) {
  // Split by a pattern with two groups: plain text, slug, word, plain text, …
  const pieces = learningText(text).split(TERM_MARK);
  const marks = refs.flatMap((ref) => numbers.get(ref) ?? []);
  return (
    <Text variant="readingBody" selectable>
      {pieces.map((piece, index) => {
        if (index % 3 === 1) return null;
        if (index % 3 === 0) return piece;
        const slug = pieces[index - 1]!;
        return (
          <Text key={index} variant="readingBody" role="link" className="font-strong underline" onPress={() => router.push({ pathname: "/learn/terms/[slug]", params: { slug } })}>
            {piece}
          </Text>
        );
      })}
      {marks.length > 0 ? <Text variant="readingCaption">{` ${marks.join("、")}`}</Text> : null}
    </Text>
  );
}

function Figure({ image }: { image: LearningArticleImage }) {
  const { background, label } = usePageColors();
  if (image.type !== "existing" || !image.asset) return null;
  const caption = learningText(image.caption);
  return (
    <View className="-mx-gutter">
      <HillPhoto url={image.asset} label={caption} credit={image.credit ? `${caption} ${image.credit}` : caption} above={background} below={background} ink={label} />
    </View>
  );
}

function Article({ article, related }: { article: CatalogArticle; related: readonly CatalogArticle[] }) {
  const hero = articleHero(article);
  const numbers = new Map(article.references.map((reference, index) => [reference.id, index + 1]));
  const figures = article.images.filter((image) => image !== hero);
  return (
    <>
      <Text variant="readingLead">{learningText(article.dek)}</Text>
      {hero ? <Figure image={hero} /> : null}
      {article.body.sections.map((section, index) => (
        <View key={learningText(section.heading)} className="gap-4 pt-8">
          <Text variant="readingHeading">{learningText(section.heading)}</Text>
          {section.paragraphs.map((paragraph) => (
            <Paragraph key={learningText(paragraph.text)} text={paragraph.text} refs={paragraph.refs} numbers={numbers} />
          ))}
          {figures[index] ? <Figure image={figures[index]} /> : null}
        </View>
      ))}
      {figures.slice(article.body.sections.length).map((image) => <Figure key={learningText(image.caption)} image={image} />)}
      {article.keyFacts.length > 0 ? (
        <Part title="记住这几句">
          <View className="gap-4">
            {article.keyFacts.map((fact) => <Paragraph key={learningText(fact.text)} text={fact.text} refs={fact.refs} numbers={numbers} />)}
          </View>
        </Part>
      ) : null}
      {related.length > 0 ? (
        <Part title="接着看">
          {related.map((item) => <Words key={item.slug} label={learningText(item.title)} href={{ pathname: "/learn/articles/[slug]", params: { slug: item.slug } }} />)}
        </Part>
      ) : null}
      <Citations items={article.references} />
    </>
  );
}

export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: catalog, isError, refetch } = useQuery(learningQueryOptions());
  const article = catalog && entryBySlug(catalog.articles, slug);
  return (
    <Page title={article ? learningText(article.title) : catalog ? "没有这一篇" : ""}>
      {!catalog && isError ? <LoadFailed message="这一篇暂时没读出来。" onRetry={() => void refetch()} /> : null}
      {article ? <Article article={article} related={article.relatedArticles.flatMap((other) => entryBySlug(catalog!.articles, other) ?? [])} /> : null}
    </Page>
  );
}
