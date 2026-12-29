import { DOUBT_WORDS, RELATION_WORDS, type Relation, type Relative } from "@zhipanda/my-panda";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, View, useWindowDimensions } from "react-native";

import { Line } from "@/components/line";
import { Text } from "@/components/ui/text";
import { Band, Title } from "@/components/words";
import { Drawing, FaceRow } from "@/features/family/drawing";
import { layoutFamily, twinsOf } from "@/features/family/layout";
import { familyQueryOptions } from "@/features/family/tree";
import { kinWord } from "@/features/family/words";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { Round } from "@/features/portraits/panda-photo";

const NEAREST: readonly Relation[] = ["mother", "father", "twin", "daughter", "son", "child"];
/** A family of up to this many is shown large. */
const FEW = 6;

const relationOf = (relative: Pick<Relative, "relation" | "doubt">) =>
  `${RELATION_WORDS.zh[relative.relation]}${relative.doubt ? `（${DOUBT_WORDS.zh[relative.doubt]}）` : ""}`;

/** Closest family first. */
function familyOf(relatives: readonly Relative[]): Relative[] {
  const rank = ({ relation }: Relative) => (NEAREST.indexOf(relation) + NEAREST.length + 1) % (NEAREST.length + 1);
  return [...relatives].sort((a, b) => rank(a) - rank(b));
}

function Relatives({ relatives }: { relatives: readonly Relative[] }) {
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

/** Its parents and those born with it, and the way to the whole family tree. */
export function FamilyPart({ slug, name, relatives }: { slug: string; name: string; relatives: readonly Relative[] }) {
  const { data: tree, isPending } = useQuery(familyQueryOptions());
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
  if (isPending) return null;
  const at = tree?.find(slug) ?? -1;
  if (!tree || at < 0) {
    return relatives.length > 0 ? <Band><Title className="pb-6">一家人</Title><Relatives relatives={relatives} /></Band> : null;
  }
  const family = tree.familyOf(at);
  const open = (other: number) => router.push({ pathname: "/family/[slug]", params: { slug: tree.pandas[other]!.slug } });
  const { father, mother, grandparents, full, sameFather, sameMother, children } = family;
  const drawn = father ?? mother ?? twinsOf(tree, at, family)[0];
  // A twin or a parent that only its own record names is not in the tree.
  const inTree = new Set([father, mother, ...grandparents, ...full, ...sameFather, ...sameMother, ...children].flatMap((kin) => (kin ? [tree.pandas[kin.at]!.slug] : [])));
  const others = relatives.filter((relative) => !inTree.has(relative.slug));
  return (
    <View className="w-full max-w-120 self-center py-12">
      <Title className="px-gutter pb-6">一家人</Title>
      {drawn ? <Drawing layout={layoutFamily(tree, at, family, width, false)} tree={tree} onOpen={open} /> : null}
      <FaceRow title={`${children.length} 个孩子`} tree={tree} kin={children} note={(child) => kinWord(tree.childWord(child))} onOpen={open} />
      {others.length > 0 ? <View className="px-gutter pt-8"><Relatives relatives={others} /></View> : null}
      <View className="mx-gutter mt-6 border-y border-line"><Line first label="看整个家谱" said={`看${name}的整个家谱`} onPress={() => open(at)} /></View>
    </View>
  );
}
