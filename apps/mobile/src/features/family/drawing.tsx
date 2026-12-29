import { type ReactNode, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/ui/text";
import { ON_PHOTO, PINK } from "@/design/colors";
import { Round } from "@/features/portraits/panda-photo";
import { useColors } from "@/lib/theme";

import { SELF, type TreeLayout, type TreeNode } from "./layout";
import type { PandaTree } from "./tree";
import { kinWord, lifeOf } from "./words";

const RING = 6;
/** Room for the longest names. */
const LABEL = 150;
/** What can be pressed below a face: its name and what it is to the one in the middle. */
const WORDS = 48;
const MOVE = { duration: 520, easing: Easing.bezier(0.22, 0.7, 0.25, 1) };

/** A panda of the drawing. It walks to its new spot when the drawing changes. */
function Node({ node, tree, onOpen, ground }: { node: TreeNode; tree: PandaTree; onOpen: (at: number) => void; ground?: string }) {
  const { ink, soft } = useColors();
  const still = useReducedMotion();
  const x = useSharedValue(node.x);
  const y = useSharedValue(node.y);
  const size = useSharedValue(node.size);
  useEffect(() => {
    for (const [value, target] of [[x, node.x], [y, node.y], [size, node.size]] as const) value.set(still ? target : withTiming(target, MOVE));
  }, [node.x, node.y, node.size, still, x, y, size]);
  const spot = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - LABEL / 2 }, { translateY: y.get() - SELF / 2 }] }));
  const face = useAnimatedStyle(() => ({ transform: [{ scale: size.get() / SELF }] }));
  const label = useAnimatedStyle(() => ({ transform: [{ translateY: size.get() / 2 }] }));

  const panda = tree.pandas[node.at]!;
  const self = node.word === "self";
  const note = self ? lifeOf(tree, node.at) : kinWord(node.word);
  const said = [panda.name, note, node.sure ? null : "未确认", !self && panda.gone ? "已离世" : null].filter(Boolean).join("，");
  const wide = self ? node.size : node.size + 24;
  const parent = node.word === "father" || node.word === "mother";
  const lifted = ground ? { textShadowColor: ground, textShadowRadius: 6 } : undefined;
  return (
    <Animated.View pointerEvents="box-none" entering={FadeIn.duration(260)} exiting={FadeOut.duration(160)} style={[styles.node, { zIndex: self ? 2 : 1 }, spot]}>
      <Pressable role="link" accessibilityLabel={said} onPress={() => onOpen(node.at)} className="active:opacity-80" style={{ position: "absolute", left: (LABEL - wide) / 2, top: (SELF - node.size) / 2, width: wide, height: node.size + WORDS }}>
        <View style={[styles.drawn, { left: (wide - LABEL) / 2, top: (node.size - SELF) / 2 }]}>
          <Animated.View style={[styles.face, face]}>
            {self ? <View style={[styles.around, { borderColor: PINK.flat, borderWidth: RING }]} /> : null}
            {node.sure ? null : <View style={[styles.around, { borderColor: ground ? ON_PHOTO.ink : soft, borderWidth: 5, borderStyle: "dotted" }]} />}
            <Round panda={panda} size={SELF} gone={panda.gone} />
          </Animated.View>
          <Animated.View style={[styles.label, { paddingTop: self ? 14 : 6 }, label]}>
            <Text variant={self ? "heading" : parent ? "headline" : "footnote"} role="none" numberOfLines={1} className={self || parent ? "text-center font-display" : "text-center font-strong"} style={[{ color: ground ? ON_PHOTO.ink : ink }, lifted]}>
              {panda.name}
            </Text>
            {note ? <Text variant={self || parent ? "footnote" : "label"} className="text-center tabular-nums" style={[{ color: ground ? ON_PHOTO.ink : soft }, lifted]}>{note}</Text> : null}
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** A panda with its parents above it. On a dark colour everything is white. */
export function Drawing({ layout, tree, onOpen, ground }: { layout: TreeLayout; tree: PandaTree; onOpen: (at: number) => void; ground?: string }) {
  const { soft } = useColors();
  const self = layout.nodes.at(-1)!.at;
  return (
    <View style={{ height: layout.height }}>
      <Animated.View key={self} entering={FadeIn.delay(260).duration(320)} style={styles.lines}>
        <Svg width="100%" height="100%">
          {layout.lines.map(({ key, path, own, sure }) => (
            <Path
              key={key}
              d={path}
              fill="none"
              stroke={own ? PINK.flat : ground ? ON_PHOTO.ink : soft}
              strokeOpacity={own ? 1 : 0.42}
              strokeWidth={own ? 6 : 3}
              strokeDasharray={sure ? undefined : own ? [1, 11] : [1, 8]}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>
      </Animated.View>
      {layout.nodes.map((node) => <Node key={tree.pandas[node.at]!.slug} node={node} tree={tree} onOpen={onOpen} ground={ground} />)}
    </View>
  );
}

/** Pandas next to each other, as many as there are. */
export function FaceRow({ title, tree, kin, note, onOpen, children }: {
  title: string;
  tree: PandaTree;
  kin: readonly { at: number; sure: boolean }[];
  note: (at: number) => string;
  onOpen: (at: number) => void;
  children?: ReactNode;
}) {
  if (kin.length === 0) return null;
  return (
    <View className="pt-8">
      <Text variant="title" className="px-gutter pb-3.5">{title}</Text>
      <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {kin.map(({ at, sure }) => {
          const panda = tree.pandas[at]!;
          const said = note(at);
          return (
            <Pressable key={panda.slug} role="link" accessibilityLabel={[panda.name, said, sure ? null : "未确认", panda.gone ? "已离世" : null].filter(Boolean).join("，")} onPress={() => onOpen(at)} className="w-24 items-center active:opacity-70">
              <Round panda={panda} size={84} gone={panda.gone} />
              <Text variant="footnote" className="pt-2 text-center font-strong" numberOfLines={1}>{panda.name}</Text>
              <Text variant="label" className="text-center tabular-nums" numberOfLines={1}>{sure ? said : `${said}，未确认`}</Text>
            </Pressable>
          );
        })}
      </Animated.ScrollView>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  node: { position: "absolute", left: 0, top: 0, width: LABEL, height: SELF },
  /** Drawn large and scaled down, so it reaches further than the face that is seen. */
  drawn: { position: "absolute", width: LABEL, height: SELF, pointerEvents: "none" },
  face: { width: SELF, height: SELF, alignSelf: "center" },
  around: { position: "absolute", left: -RING, top: -RING, right: -RING, bottom: -RING, borderRadius: SELF },
  label: { position: "absolute", left: 0, right: 0, top: SELF / 2 },
  lines: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  row: { gap: 6, paddingHorizontal: 16 },
});
