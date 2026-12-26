import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { type PandaListItem, pandaIndexQueryOptions, searchPandas } from "@/features/pandas/pandas";
import { PandaHead } from "@/features/portraits/panda-picture";
import { shortPlace } from "@/features/roster/places";

const SHOWN = 20;

/** Tells apart those who share a name. */
function aboutOf({ birthDate, deceased, place }: PandaListItem): string | null {
  const born = birthDate ? `${birthDate.slice(0, 4)} 年出生` : null;
  const now = deceased ? "已经离开了我们" : place ? `住在${shortPlace(place)}` : null;
  return [born, now].filter(Boolean).join("，") || null;
}

export default function SearchScreen() {
  const [query, setQuery] = useState("");
  const { data: pandas, isError, refetch } = useQuery(pandaIndexQueryOptions());
  const found = pandas && query.trim() ? searchPandas(pandas, query).slice(0, SHOWN) : [];
  return (
    <Page title="找熊猫" keyboardShouldPersistTaps="handled">
      <TextField autoFocus autoCorrect={false} returnKeyType="search" value={query} onChangeText={setQuery} placeholder="叫什么名字，或者住在哪" accessibilityLabel="名字或住的地方" />
      {isError && !pandas ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : null}
      <View className="pt-3">
        {found.map((panda, index) => (
          <Line
            key={panda.id}
            first={index === 0}
            label={panda.name}
            detail={aboutOf(panda)}
            href={{ pathname: "/pandas/[slug]", params: { slug: panda.slug } }}
          >
            <PandaHead slug={panda.slug} size={52} />
          </Line>
        ))}
        {pandas && query.trim() && found.length === 0 ? <Text className="pt-4">没有叫这个名字的。</Text> : null}
      </View>
    </Page>
  );
}
