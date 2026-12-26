import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { entryBySlug, learningText } from "@/features/learning/catalog";
import { Citations } from "@/features/learning/citations";
import { learningQueryOptions } from "@/features/learning/use-catalog";

export default function TermScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: catalog, isError, refetch } = useQuery(learningQueryOptions());
  const term = catalog && entryBySlug(catalog.terms, slug);
  const related = term?.relatedSlugs.flatMap((other) => entryBySlug(catalog!.terms, other) ?? []) ?? [];
  return (
    <Page title={term ? learningText(term.term) : catalog ? "没有这个词" : ""}>
      {!catalog && isError ? <LoadFailed message="这个词暂时没读出来。" onRetry={() => void refetch()} /> : null}
      {term ? <Text variant="readingLead">{learningText(term.definition)}</Text> : null}
      <View className="flex-row flex-wrap gap-x-6 pt-6">
        {related.map((item) => (
          <Words key={item.slug} label={learningText(item.term)} href={{ pathname: "/learn/terms/[slug]", params: { slug: item.slug } }} />
        ))}
      </View>
      {term ? <Citations items={term.sources.map((source) => ({ title: learningText(source.title), url: source.url }))} /> : null}
    </Page>
  );
}
