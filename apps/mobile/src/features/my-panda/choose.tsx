import { useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { HEROES } from "@/features/portraits/heroes";
import { Round } from "@/features/portraits/panda-photo";
import { type Panda, ageOf, byAge } from "@/features/roster/roster";
import { successHaptic } from "@/lib/haptics";

import { chooseMyPanda, useNow } from "./store";

const FIRST = 24;

/** Those whose face shows well. Any other living panda can be chosen on its own page. */
export function Choose({ pandas, onChosen }: { pandas: readonly Panda[]; onChosen?: () => void }) {
  const now = useNow();
  const [all, setAll] = useState(false);
  const best = (panda: Panda) => Number(panda.slug in HEROES);
  const sorted = byAge(pandas).sort((a, b) => best(b) - best(a));
  return (
    <View>
      <Text variant="heading" accessibilityRole="header">先挑一只熊猫</Text>
      <Text className="pt-2 pb-7 text-soft">以后每次打开，先看到的就是它。</Text>
      <View className="flex-row flex-wrap gap-y-6">
        {(all ? sorted : sorted.slice(0, FIRST)).map((panda) => {
          const age = ageOf(panda, now) ?? "生年不详";
          return (
            <Pressable
              key={panda.id}
              role="button"
              accessibilityLabel={`${panda.name}，${age}`}
              onPress={() => {
                successHaptic();
                chooseMyPanda(panda);
                onChosen?.();
              }}
              className="w-1/3 items-center active:opacity-70"
            >
              <Round panda={panda} size={102} />
              <Text variant="headline" role="none" className="pt-2.5 font-display" numberOfLines={1}>{panda.name}</Text>
              <Text variant="footnote" className="text-soft tabular-nums">{age}</Text>
            </Pressable>
          );
        })}
      </View>
      <View className="pt-7">
        {!all && sorted.length > FIRST ? <Words label={`看全部 ${sorted.length} 只`} onPress={() => setAll(true)} /> : null}
        <Words icon="find" label="想选的不在这里，找一找" href="/search" />
      </View>
    </View>
  );
}
