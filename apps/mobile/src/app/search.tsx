import { useQuery } from "@tanstack/react-query";
import { shuffled } from "@zhipanda/my-panda/questions";
import { useState } from "react";
import { View } from "react-native";

import { Icon } from "@/components/icons";
import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { useToday } from "@/features/my-panda/store";
import { Round } from "@/features/portraits/panda-photo";
import { PhotoWall } from "@/features/portraits/photo-wall";
import { finderQueryOptions, type Hit, whyFound } from "@/features/search/finder";

const SHOWN = 20;
const OFFERED = 6;

function HitLine({ hit, first }: { hit: Hit; first: boolean }) {
  if (hit.kind === "place") {
    return (
      <Line
        first={first}
        label={hit.place.name}
        detail={`这里有 ${hit.residents.length} 只熊猫`}
        href={{ pathname: "/institutions/[slug]", params: { slug: hit.place.venue!, site: hit.place.slug } }}
      >
        <View className="h-15 w-15 items-center justify-center"><Icon name="pin" size={32} /></View>
      </Line>
    );
  }
  return (
    <Line first={first} label={hit.panda.name} detail={whyFound(hit)} href={{ pathname: "/pandas/[slug]", params: { slug: hit.panda.slug } }}>
      <Round panda={hit.panda} size={60} />
    </Line>
  );
}

export default function SearchScreen() {
  const today = useToday();
  const [query, setQuery] = useState("");
  const { data: finder, isError, refetch } = useQuery(finderQueryOptions());
  const asked = query.trim();
  const found = finder && asked ? finder.find(asked, Date.parse(today)).filter((hit) => hit.kind === "panda" || hit.place.venue).slice(0, SHOWN) : [];
  const near: Hit[] = finder && asked && found.length === 0 ? finder.near(asked).map((panda) => ({ kind: "panda", panda, by: "name", word: null })) : [];
  // Others every day, for who has no name in mind.
  const offered = finder && !asked ? shuffled(finder.pandas.filter((panda) => panda.alive && panda.hasFullBleedCover), today).slice(0, OFFERED) : [];
  return (
    <Page alone title="找熊猫" keyboardShouldPersistTaps="handled">
      <TextField autoFocus autoCorrect={false} returnKeyType="search" value={query} onChangeText={setQuery} placeholder="名字、小名、生日、住在哪" accessibilityLabel="名字、小名、生日或住的地方" />
      {isError && !finder ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : null}
      <View className="pt-3">
        {finder && asked && found.length === 0 ? <Text variant="headline" className="pt-4 pb-2">没有叫「{asked}」的。{near.length > 0 ? "是不是找它们？" : ""}</Text> : null}
        {[...found, ...near].map((hit, index) => <HitLine key={hit.kind === "panda" ? hit.panda.id : hit.place.slug} hit={hit} first={index === 0} />)}
        {offered.length > 0 ? (
          <View className="pt-5">
            <Text variant="headline" className="pb-3">没想好找谁，就看看它们</Text>
            <PhotoWall across={3} pandas={offered} />
          </View>
        ) : null}
      </View>
    </Page>
  );
}
