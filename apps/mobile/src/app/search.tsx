import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { localToday } from "@/features/engagement/seen";
import { shuffled } from "@/features/faces/round";
import { type PandaListItem, pandaIndexQueryOptions, searchPandas } from "@/features/pandas/pandas";
import { PandaHead } from "@/features/portraits/panda-picture";
import { Shelf } from "@/features/portraits/shelf";
import { shortPlace } from "@/features/roster/places";
import { hasPicture } from "@/features/roster/roster";

const SHOWN = 20;
const OFFERED = 6;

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
  // Others every day, for who has no name in mind.
  const offered = pandas && !query.trim() ? shuffled(pandas.filter((panda) => panda.alive && hasPicture(panda)), localToday()).slice(0, OFFERED) : [];
  return (
    <Page alone title="找熊猫" keyboardShouldPersistTaps="handled">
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
        {offered.length > 0 ? (
          <View className="-mx-gutter pt-5">
            <Text variant="headline" className="px-gutter pb-3">没想好找谁，就看看它们</Text>
            <Shelf pandas={offered} onPress={({ slug }) => router.push({ pathname: "/pandas/[slug]", params: { slug } })} />
          </View>
        ) : null}
        {pandas && query.trim() && found.length === 0 ? <Text className="pt-4">没有叫这个名字的。</Text> : null}
      </View>
    </Page>
  );
}
