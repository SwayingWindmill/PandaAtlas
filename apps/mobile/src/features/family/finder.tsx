import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Line } from "@/components/line";
import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { Round } from "@/features/portraits/panda-photo";
import { finderQueryOptions } from "@/features/search/finder";
import { useToday } from "@/features/my-panda/store";
import { useBackToClose } from "@/lib/use-back-to-close";

import type { PandaTree } from "./tree";
import { inWords, lifeOf } from "./words";

const QUICK = ["he-hua-chengdu", "fu-bao", "xiang-xiang", "meng-lan", "qizai-qinling", "qing-bao"];
/** The father of the pandas born in Shirahama, and of a line that goes on. */
const EIMEI = "eimei-shirahama";
const SHOWN = 20;

/** The confirmed line of parents and children that is told on a page of its own. */
export function toldLine(tree: PandaTree): number[] {
  const first = tree.find(EIMEI);
  return first < 0 ? [] : tree.lineFrom(first);
}

/** Asks for one panda of the family tree. */
export function Finder({ tree, title, onPick, onClose, onLine }: {
  tree: PandaTree;
  title: string;
  onPick: (at: number) => void;
  onClose: () => void;
  /** Shows the line; without it no families are proposed. */
  onLine?: () => void;
}) {
  const [query, setQuery] = useState("");
  const { data: finder } = useQuery(finderQueryOptions());
  const today = Date.parse(useToday());
  useBackToClose(true, onClose);
  const asked = query.trim();
  const found = asked && finder ? finder.find(asked, today).flatMap((hit) => (hit.kind === "panda" ? [tree.find(hit.panda.slug)] : [])).filter((at) => at >= 0).slice(0, SHOWN) : [];
  const quick = QUICK.map((slug) => tree.find(slug)).filter((at) => at >= 0);
  const eimei = tree.find(EIMEI);
  const cubs = eimei < 0 ? 0 : tree.childrenOf(eimei).length;
  const line = toldLine(tree);
  return (
    <Page alone title={title} onBack={onClose} keyboardShouldPersistTaps="handled">
      <TextField autoCorrect={false} returnKeyType="search" value={query} onChangeText={setQuery} placeholder="名字" accessibilityLabel="熊猫的名字" />
      {asked ? (
        <View className="pt-3">
          {found.map((at, index) => (
            <Line key={at} first={index === 0} label={tree.pandas[at]!.name} detail={lifeOf(tree, at)} onPress={() => onPick(at)}>
              <Round panda={tree.pandas[at]!} size={60} gone={tree.pandas[at]!.gone} />
            </Line>
          ))}
          {finder && found.length === 0 ? <Text className="pt-3">家谱里没有这个名字。</Text> : null}
        </View>
      ) : (
        <>
          <View className="flex-row flex-wrap gap-y-6 pt-7">
            {quick.map((at) => {
              const panda = tree.pandas[at]!;
              return (
                <Pressable key={at} role="button" accessibilityLabel={panda.name} onPress={() => onPick(at)} className="w-1/3 items-center active:opacity-70">
                  <Round panda={panda} size={102} />
                  <Text className="pt-2 font-strong" numberOfLines={1}>{panda.name}</Text>
                </Pressable>
              );
            })}
          </View>
          {onLine && cubs > 0 ? (
            <View className="pt-9 pb-10">
              <Text variant="title" className="pb-1">有意思的几家</Text>
              <Line first label={`${tree.pandas[eimei]!.name}有 ${cubs} 个孩子`} detail="都生在日本白浜" onPress={() => onPick(eimei)}>
                <Round panda={tree.pandas[eimei]!} size={72} gone={tree.pandas[eimei]!.gone} />
              </Line>
              {line.length > 2 ? (
                <Line label={`${inWords(line.length)}代，一条线`} detail={`从${tree.pandas[line[0]!]!.name}数到${tree.pandas[line.at(-1)!]!.name}`} onPress={onLine}>
                  <Round panda={tree.pandas[line.at(-1)!]!} size={72} gone={tree.pandas[line.at(-1)!]!.gone} />
                </Line>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </Page>
  );
}
