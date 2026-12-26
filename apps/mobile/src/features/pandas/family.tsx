import { DOUBT_WORDS, RELATION_WORDS, type Relation, type Relative } from "@zhipanda/my-panda";
import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";

import { Nook } from "@/components/scene";
import { Text } from "@/components/ui/text";
import { GUTTER } from "@/design/tokens";
import { DrawnFace } from "@/features/portraits/drawn-face";
import { PandaBust } from "@/features/portraits/panda-picture";
import { hasPicture } from "@/features/roster/roster";

const NEAREST: readonly Relation[] = ["mother", "father", "twin", "daughter", "son", "child"];
const WIDTH = 104;
const TALL = 112;

export const relationOf = (relative: Pick<Relative, "relation" | "doubt">) =>
  `${RELATION_WORDS.zh[relative.relation]}${relative.doubt ? `（${DOUBT_WORDS.zh[relative.doubt]}）` : ""}`;

/** Closest family first. */
export function familyOf(relatives: readonly Relative[]): Relative[] {
  const rank = ({ relation }: Relative) => (NEAREST.indexOf(relation) + NEAREST.length + 1) % (NEAREST.length + 1);
  return [...relatives].sort((a, b) => rank(a) - rank(b));
}

/** One row across the whole width of a page. */
export function Family({ relatives }: { relatives: readonly Relative[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
      {familyOf(relatives).map((relative) => (
        <Pressable
          key={relative.id}
          role="link"
          accessibilityLabel={`${relative.name}，${relationOf(relative)}`}
          onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug: relative.slug } })}
          className="active:opacity-70"
          style={{ width: WIDTH }}
        >
          <Nook className="items-center justify-center" style={{ height: TALL }}>
            {hasPicture(relative) ? <PandaBust slug={relative.slug} width={WIDTH} tall={TALL} /> : <View><DrawnFace width={76} /></View>}
          </Nook>
          <Text className="pt-2 font-strong" numberOfLines={1}>{relative.name}</Text>
          <Text variant="label" className="text-soft">{RELATION_WORDS.zh[relative.relation]}</Text>
          {relative.doubt ? <Text variant="label" className="text-soft">{DOUBT_WORDS.zh[relative.doubt]}</Text> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}
