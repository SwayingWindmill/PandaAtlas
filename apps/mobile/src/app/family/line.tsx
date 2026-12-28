import { useQuery } from "@tanstack/react-query";
import type { Step } from "@zhipanda/my-panda/family";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Chain, Ends } from "@/features/family/chain";
import { toldLine } from "@/features/family/finder";
import { familyQueryOptions, yearOf } from "@/features/family/tree";
import { inWords, kinWord } from "@/features/family/words";

/** Generation after generation, from one panda down to the youngest. */
export default function LineScreen() {
  const { data: tree, isError, refetch } = useQuery(familyQueryOptions());
  const line = tree ? toldLine(tree) : [];
  const [first, last] = [line[0], line.at(-1)];
  if (!tree || first === undefined || last === undefined) {
    return <Page alone title={isError ? "家谱" : undefined}>{isError ? <LoadFailed message="家谱暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在一代一代数下来</Text>}</Page>;
  }
  const born = (at: number) => (yearOf(tree.pandas[at]!) ? `${yearOf(tree.pandas[at]!)} 年出生` : null);
  const steps = line.map((at, index): Step => ({ at, word: index === 0 ? null : tree.childWord(at), sure: true }));
  return (
    <Page alone title={`${inWords(line.length)}代，一条线`}>
      <Ends tree={tree} from={first} to={last} />
      <Chain
        tree={tree}
        steps={steps}
        note={(index) => [index === 0 ? null : `${tree.pandas[line[index - 1]!]!.name}的${kinWord(steps[index]!.word!)}`, born(line[index]!)].filter(Boolean).join("\n")}
      />
      <Text variant="footnote" className="pt-6 pb-12 text-soft">{`从${tree.pandas[first]!.name}到${tree.pandas[last]!.name}，爸妈传给孩子，正好${inWords(line.length)}代。`}</Text>
    </Page>
  );
}
