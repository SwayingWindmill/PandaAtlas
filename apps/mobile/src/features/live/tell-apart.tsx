import { PAIRS, type Pair } from "@zhipanda/my-panda/live";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { TabsRow } from "@/components/tabs-row";
import { Text } from "@/components/ui/text";
import { Band } from "@/components/words";
import { rememberFace } from "@/features/faces/known";
import { Round } from "@/features/portraits/panda-photo";
import { useCredit } from "@/features/portraits/shot";
import type { Panda } from "@/features/roster/roster";
import { selectionHaptic, successHaptic } from "@/lib/haptics";

type Told = Pair["pandas"][number];

function One({ panda, told, which, right, onPress }: { panda: Panda; told: Told | null; which: number; right: boolean; onPress: () => void }) {
  const credit = useCredit(panda);
  return (
    <Pressable role={told ? "link" : "button"} accessibilityLabel={told ? `${panda.name}，${told.told.zh}` : `第 ${which} 只`} onPress={onPress} className="flex-1 items-center active:opacity-80">
      <Round panda={panda} size={154} ring={right ? 6 : 0} />
      {told ? (
        <>
          <Text variant="figure" className="pt-3">{panda.name}</Text>
          <Text variant="footnote" className="self-stretch pt-0.5 text-soft">{told.told.zh}</Text>
          {credit ? <Text variant="label" className="self-stretch pt-1.5 text-soft">{`照片 ${credit}`}</Text> : null}
        </>
      ) : null}
    </Pressable>
  );
}

/** Two of them share a camera: find the one that is asked for. */
function Asked({ pair: { heading, pandas }, roster }: { pair: Pair; roster: readonly Panda[] }) {
  const [guess, setGuess] = useState<string | null>(null);
  const answer = pandas[1]!;
  const press = (slug: string) => {
    if (guess) return router.push({ pathname: "/pandas/[slug]", params: { slug } });
    setGuess(slug);
    if (slug !== answer.slug) return selectionHaptic();
    successHaptic();
    void rememberFace(roster.find((panda) => panda.slug === slug)!.id);
  };
  return (
    <>
      <View accessibilityLiveRegion="polite" className="pt-4">
        <Text variant="title">{guess === null ? `哪只是${answer.name.zh}？` : guess === answer.slug ? "对，就是它" : "是另外一只"}</Text>
        <Text className="pt-1 text-soft">{guess === null ? "这里住着两只，点一下猜猜。" : `${heading.zh}。`}</Text>
      </View>
      <View className="flex-row gap-3 pt-6">
        {pandas.map((told, index) => <One key={told.slug} panda={roster.find((panda) => panda.slug === told.slug)!} told={guess ? told : null} which={index + 1} right={guess !== null && told === answer} onPress={() => press(told.slug)} />)}
      </View>
    </>
  );
}

export function TellApart({ roster }: { roster: readonly Panda[] }) {
  const pairs = PAIRS.filter(({ pandas }) => pandas.every(({ slug }) => roster.some((panda) => panda.slug === slug)));
  const [chosen, setChosen] = useState(pairs[0]?.place.zh ?? "");
  const pair = pairs.find(({ place }) => place.zh === chosen);
  if (!pair) return null;
  return (
    <Band>
      <TabsRow label="哪里的两只" value={chosen} options={pairs.map(({ place }) => ({ value: place.zh, label: place.zh }))} onChange={setChosen} />
      <Asked key={chosen} pair={pair} roster={roster} />
    </Band>
  );
}
