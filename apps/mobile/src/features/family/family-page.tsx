import { useQuery } from "@tanstack/react-query";
import type { Kin } from "@zhipanda/my-panda/family";
import { router } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { type ScrollView, View, useWindowDimensions } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { useMyPanda } from "@/features/my-panda/store";
import { shareFamily } from "@/features/pandas/share-card";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { GREY } from "@/features/portraits/panda-photo";
import { useClosest } from "@/features/portraits/shot";
import { useBackToClose } from "@/lib/use-back-to-close";

import { Drawing, FaceRow } from "./drawing";
import { Finder } from "./finder";
import { layoutFamily, twinsOf } from "./layout";
import { type PandaTree, familyQueryOptions } from "./tree";
import { familySentence, kinWord, yearOf } from "./words";

/** The two that are shown first, for a fan without a panda of their own. */
export const FAMOUS = ["he-hua-chengdu", "fu-bao"] as const;

/** From the fan's own panda to this one, or from this one to one that everybody knows. */
function endsOf(tree: PandaTree, slug: string, mine: string | undefined): { from: string; to: string } {
  const from = [mine, ...FAMOUS].find((one) => one !== undefined && one !== slug && tree.find(one) >= 0) ?? slug;
  return mine === slug ? { from: slug, to: from } : { from, to: slug };
}

function Shown({ tree, slug, onOpen, onBack, onFind }: { tree: PandaTree; slug: string; onOpen: (at: number) => void; onBack?: () => void; onFind: () => void }) {
  const at = tree.find(slug);
  const panda = tree.pandas[at]!;
  const mine = useMyPanda()?.panda?.slug;
  const ground = useClosest(panda)?.ground ?? ON_PHOTO.ground;
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const family = tree.familyOf(at);
  const layout = layoutFamily(tree, at, family, width);
  const beside = new Set(twinsOf(tree, at, family).map((kin) => kin.at));
  const all = [family.father, family.mother, ...family.grandparents, ...family.full, ...family.sameFather, ...family.sameMother, ...family.children].filter((kin) => kin !== null);
  const born = (word: string, other: number) => [word, yearOf(tree.pandas[other]!)].filter(Boolean).join(" ");
  const sibling = (other: number) => born(kinWord(tree.siblingWord(at, other)), other);
  const ends = endsOf(tree, slug, mine);
  const other = tree.pandas[tree.find(ends.from === slug ? ends.to : ends.from)]!;
  const open = (next: number) => {
    if (next === at) return router.push({ pathname: "/pandas/[slug]", params: { slug } });
    scroll.current?.scrollTo({ y: 0, animated: true });
    onOpen(next);
  };
  const row = (title: string, kin: readonly Kin[], note: (at: number) => string) => <FaceRow title={title} tree={tree} kin={kin} note={note} onOpen={open} />;
  return (
    <Page
      ref={scroll}
      alone
      bands
      colour={ground}
      onBack={onBack}
      signs={
        <>
          <IconButton icon="find" label="换一只熊猫" onPress={onFind} />
          <IconButton icon="send" label={`把${panda.name}一家发给朋友`} onPress={() => void shareFamily(`${panda.name}一家`, slug).catch(() => undefined)} />
        </>
      }
      foot={
        other.slug === slug ? undefined : (
          <Words
            main
            wide
            icon="twig"
            label={ends.from === slug ? "它和别的熊猫怎么连上" : `从${other.name}怎么走到${panda.name}`}
            onPress={() => router.push({ pathname: "/family/way", params: ends })}
          />
        )
      }
    >
      <View className="w-full max-w-120 self-center pb-36">
        <View className="gap-1.5 px-gutter pt-1 pb-6">
          <Text variant="display" accessibilityRole="header" accessibilityLiveRegion="polite">{`${panda.name}一家`}</Text>
          <Text>{familySentence(tree, family)}</Text>
        </View>
        <Drawing layout={layout} tree={tree} onOpen={open} ground={ground} />
        {row(`${family.children.length} 个孩子`, family.children, (child) => born(kinWord(tree.childWord(child)), child))}
        {row("同爸爸同妈妈", family.full.filter((kin) => !beside.has(kin.at)), sibling)}
        {family.father ? row(`${tree.pandas[family.father.at]!.name}的其他孩子`, family.sameFather, sibling) : null}
        {family.mother ? row(`${tree.pandas[family.mother.at]!.name}的其他孩子`, family.sameMother, sibling) : null}
        <Text variant="footnote" className="px-gutter pt-8">
          {[
            panda.gone || all.some((kin) => tree.pandas[kin.at]!.gone) ? `${GREY ? "灰色" : "淡一些"}的照片是已经离世的。` : "",
            layout.nodes.some((node) => !node.sure) ? "虚线是还没有确认的。" : "",
            "没查到的就空着，不代表它没有家人。",
          ].join("")}
        </Text>
      </View>
    </Page>
  );
}

/** The family of one panda. Whoever is pressed walks to the middle, with a family of its own. */
export function FamilyPage({ slug }: { slug: string }) {
  const { data: tree, isError, refetch } = useQuery(familyQueryOptions());
  const [trail, setTrail] = useState<readonly string[]>([slug]);
  const [finding, setFinding] = useState(false);
  const back = trail.length > 1 ? () => setTrail((before) => before.slice(0, -1)) : undefined;
  useBackToClose(!finding && back !== undefined, back ?? (() => undefined));
  const shown = trail.at(-1)!;
  if (!tree) {
    return <Page alone title={isError ? "家谱" : undefined}>{isError ? <LoadFailed message="家谱暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在找它的家人</Text>}</Page>;
  }
  const open = (at: number) => setTrail((before) => [...before, tree.pandas[at]!.slug]);
  if (finding) {
    return (
      <Finder
        tree={tree}
        title="看谁一家"
        onClose={() => setFinding(false)}
        onLine={() => router.push("/family/line")}
        onPick={(at) => {
          setFinding(false);
          if (tree.pandas[at]!.slug !== shown) open(at);
        }}
      />
    );
  }
  if (tree.find(shown) < 0) {
    return (
      <Page alone title="还没查到它的家人">
        <Words main icon="find" label="看看别的熊猫" onPress={() => setFinding(true)} />
      </Page>
    );
  }
  return <Shown tree={tree} slug={shown} onOpen={open} onBack={back} onFind={() => setFinding(true)} />;
}
