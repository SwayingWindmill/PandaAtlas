import type { Step } from "@zhipanda/my-panda/family";
import { router } from "expo-router";
import { Pressable, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Icon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { GUTTER } from "@/design/tokens";
import { PINK } from "@/design/colors";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { Round } from "@/features/portraits/panda-photo";

import { layoutChain } from "./layout";
import type { PandaTree } from "./tree";

export const openFamily = (tree: PandaTree, at: number) => router.push({ pathname: "/family/[slug]", params: { slug: tree.pandas[at]!.slug } });

/** The two ends of a chain, large. With `onChange` each can be swapped for another panda. */
export function Ends({ tree, from, to, onChange }: { tree: PandaTree; from: number; to: number; onChange?: (end: "from" | "to") => void }) {
  const end = (at: number, which: "from" | "to") => {
    const panda = tree.pandas[at]!;
    return (
      <Pressable role={onChange ? "button" : "link"} accessibilityLabel={onChange ? `换掉${panda.name}` : panda.name} onPress={() => (onChange ? onChange(which) : openFamily(tree, at))} className="flex-1 items-center active:opacity-70">
        <Round panda={panda} size={112} />
        <Text variant="headline" role="none" className="pt-2 font-display" numberOfLines={1}>{panda.name}</Text>
      </Pressable>
    );
  };
  return (
    <View className="flex-row items-center pt-5">
      {end(from, "from")}
      <View className="pb-9"><Icon name="arrow" /></View>
      {end(to, "to")}
    </View>
  );
}

/** One panda after the other, tied together by a line. */
export function Chain({ tree, steps, note }: { tree: PandaTree; steps: readonly Step[]; note: (index: number) => string }) {
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * GUTTER;
  const { spots, paths, height } = layoutChain(steps.length, width);
  return (
    <View className="mt-6" style={{ height }}>
      <Svg width={width} height={height} style={{ position: "absolute" }}>
        {paths.map((path, index) => (
          <Path key={path} d={path} fill="none" stroke={PINK.flat} strokeWidth={8} strokeLinecap="round" strokeDasharray={steps[index + 1]!.sure ? undefined : [1, 14]} />
        ))}
      </Svg>
      {steps.map(({ at, sure }, index) => {
        const { y, size, right } = spots[index]!;
        const panda = tree.pandas[at]!;
        const words = note(index);
        return (
          <Pressable
            key={panda.slug}
            role="link"
            accessibilityLabel={[panda.name, words.replaceAll("\n", "，"), sure ? null : "未确认", panda.gone ? "已离世" : null].filter(Boolean).join("，")}
            onPress={() => openFamily(tree, at)}
            className="absolute inset-x-0 items-center gap-4 active:opacity-70"
            style={{ top: y - size / 2, flexDirection: right ? "row-reverse" : "row", paddingHorizontal: (spots[0]!.size - size) / 2 }}
          >
            <Round panda={panda} size={size} ring={index === 0 || index === steps.length - 1 ? 5 : 0} gone={panda.gone} />
            <View className="min-w-0 flex-1">
              <Text variant="headline" role="none" className="font-display" numberOfLines={1} style={{ textAlign: right ? "right" : "left" }}>{panda.name}</Text>
              <Text variant="footnote" className="text-soft tabular-nums" style={{ textAlign: right ? "right" : "left" }}>{words}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
