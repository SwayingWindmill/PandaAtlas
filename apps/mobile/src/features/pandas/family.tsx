import { DOUBT_WORDS, RELATION_WORDS, type Relation, type Relative } from "@zhipanda/my-panda";
import { router } from "expo-router";
import { View } from "react-native";

import { Words } from "@/components/words";
import { Shelf } from "@/features/portraits/shelf";
import { hasPicture } from "@/features/roster/roster";

const NEAREST: readonly Relation[] = ["mother", "father", "twin", "daughter", "son", "child"];
const NAMED = 12;

export const relationOf = (relative: Pick<Relative, "relation" | "doubt">) =>
  `${RELATION_WORDS.zh[relative.relation]}${relative.doubt ? `（${DOUBT_WORDS.zh[relative.doubt]}）` : ""}`;

/** Closest family first: those with a picture sit, the others are named. */
export function familyOf(relatives: readonly Relative[]): { sitting: Relative[]; named: Relative[] } {
  const rank = ({ relation }: Relative) => (NEAREST.indexOf(relation) + NEAREST.length + 1) % (NEAREST.length + 1);
  const sorted = [...relatives].sort((a, b) => rank(a) - rank(b));
  return { sitting: sorted.filter(hasPicture), named: sorted.filter((relative) => !hasPicture(relative)) };
}

/** Lies across the whole width of a page. */
export function Family({ relatives }: { relatives: readonly Relative[] }) {
  const { sitting, named } = familyOf(relatives);
  const open = (slug: string) => router.push({ pathname: "/pandas/[slug]", params: { slug } });
  return (
    <View>
      {sitting.length > 0 ? (
        <Shelf
          pandas={sitting.map((relative) => ({ id: relative.id, slug: relative.slug, name: relative.name, detail: relationOf(relative) }))}
          across={Math.min(3, Math.max(2, sitting.length))}
          height={sitting.length > 2 ? 124 : 158}
          onPress={({ slug }) => open(slug)}
        />
      ) : null}
      {named.length > 0 ? (
        <View className="flex-row flex-wrap gap-x-6 px-gutter">
          {named.slice(0, NAMED).map((relative) => (
            <Words key={relative.id} label={relative.name} detail={relationOf(relative)} href={{ pathname: "/pandas/[slug]", params: { slug: relative.slug } }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
