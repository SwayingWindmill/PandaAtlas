import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { Chain, Ends } from "@/features/family/chain";
import { FAMOUS } from "@/features/family/family-page";
import { Finder } from "@/features/family/finder";
import { type PandaTree, familyQueryOptions } from "@/features/family/tree";
import { kinWord, wayTitle } from "@/features/family/words";
import { shareFamily } from "@/features/pandas/share-card";
import { hasFace } from "@/features/roster/roster";

type Between = Record<"from" | "to", number>;

const oneOf = (list: readonly number[]) => list[Math.floor(Math.random() * list.length)];

/** Two that can be seen, and that are connected. */
function anyTwo(tree: PandaTree): Between | null {
  const seen = tree.pandas.flatMap((panda, at) => (hasFace(panda) ? [at] : []));
  const from = oneOf(seen);
  const to = from === undefined ? undefined : oneOf(seen.filter((at) => at !== from && tree.way(from, at)));
  return from === undefined || to === undefined ? null : { from, to };
}

function Way({ tree, asked }: { tree: PandaTree; asked: Between }) {
  const [between, setBetween] = useState(asked);
  const [finding, setFinding] = useState<"from" | "to" | null>(null);
  const { from, to } = between;
  if (finding) {
    return (
      <Finder
        tree={tree}
        title="换一只"
        onClose={() => setFinding(null)}
        onPick={(at) => {
          setBetween({ ...between, [finding]: at });
          setFinding(null);
        }}
      />
    );
  }
  const steps = tree.way(from, to);
  const title = wayTitle(tree, from, to, steps);
  return (
    <Page alone signs={<IconButton icon="send" label="发给朋友" onPress={() => void shareFamily(title, tree.pandas[to]!.slug).catch(() => undefined)} />}>
      <Text variant="display" accessibilityRole="header" accessibilityLiveRegion="polite">{title.replace("，", "，\n")}</Text>
      <Ends tree={tree} from={from} to={to} onChange={setFinding} />
      {steps ? <Chain tree={tree} steps={steps} note={(index) => (index === 0 ? "从它出发" : `${tree.pandas[steps[index - 1]!.at]!.name}的${kinWord(steps[index]!.word!)}`)} /> : null}
      <Text variant="footnote" className="pt-6 text-soft">
        {steps ? "顺着爸爸、妈妈、孩子一只一只找过去，这是最近的一条路。它们不一定有血缘，有几步是靠一对爸爸妈妈连上的。" : "记录里还没有把这两家连起来的熊猫。点上面的照片，换一只试试。"}
      </Text>
      <View className="pt-6 pb-12">
        <Words main wide icon="again" label="随便来两只" onPress={() => setBetween(anyTwo(tree) ?? between)} />
      </View>
    </Page>
  );
}

export default function WayScreen() {
  const { from = FAMOUS[0], to = FAMOUS[1] } = useLocalSearchParams<{ from?: string; to?: string }>();
  const { data: tree, isError, refetch } = useQuery(familyQueryOptions());
  if (!tree) {
    return <Page alone title={isError ? "家谱" : undefined}>{isError ? <LoadFailed message="家谱暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在一只一只找过去</Text>}</Page>;
  }
  const asked = { from: tree.find(from), to: tree.find(to) };
  if (asked.from < 0 || asked.to < 0) return <Page title="家谱里没有这只熊猫" />;
  return <Way key={`${from} ${to}`} tree={tree} asked={asked} />;
}
