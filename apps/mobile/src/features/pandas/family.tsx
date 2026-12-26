import { DOUBT_WORDS, RELATION_WORDS, type Relation, type Relative } from "@zhipanda/my-panda";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { Round } from "@/features/portraits/panda-photo";

const NEAREST: readonly Relation[] = ["mother", "father", "twin", "daughter", "son", "child"];
/** A family of up to this many is shown large. */
const FEW = 6;

export const relationOf = (relative: Pick<Relative, "relation" | "doubt">) =>
  `${RELATION_WORDS.zh[relative.relation]}${relative.doubt ? `（${DOUBT_WORDS.zh[relative.doubt]}）` : ""}`;

/** Closest family first. */
export function familyOf(relatives: readonly Relative[]): Relative[] {
  const rank = ({ relation }: Relative) => (NEAREST.indexOf(relation) + NEAREST.length + 1) % (NEAREST.length + 1);
  return [...relatives].sort((a, b) => rank(a) - rank(b));
}

export function Family({ relatives }: { relatives: readonly Relative[] }) {
  const across = relatives.length > FEW ? 3 : 2;
  const size = across === 2 ? 148 : 98;
  return (
    <View className="flex-row flex-wrap justify-center gap-y-6">
      {familyOf(relatives).map((relative) => (
        <Pressable
          key={relative.id}
          role="link"
          accessibilityLabel={`${relative.name}，${relationOf(relative)}`}
          onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: relative.slug } })}
          className="items-center active:opacity-70"
          style={{ width: `${100 / across}%` }}
        >
          <Round panda={relative} size={size} />
          <Text variant={across === 2 ? "headline" : "body"} className="px-1 pt-3 font-display" numberOfLines={1}>{relative.name}</Text>
          <Text variant="footnote" className="text-soft">{relationOf(relative)}</Text>
        </Pressable>
      ))}
    </View>
  );
}
