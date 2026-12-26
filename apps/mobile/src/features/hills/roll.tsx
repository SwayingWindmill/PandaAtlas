import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { HILL_TYPE } from "@/design/hill-type";

import { type Sitter, byHome } from "./land";
import { Press } from "./press";

/**
 * Everyone on the hills by name. The hills are one picture, so this is how a screen reader and a keyboard reach
 * the pandas; a phone that cannot draw the hills shows it instead of them.
 */
export function Roll({ sitters, who, ink, ground, top, shown, onOpen }: {
  sitters: readonly Sitter[];
  /** Which of them, as indices. */
  who: readonly number[];
  ink: string;
  ground: string;
  top: number;
  shown: boolean;
  onOpen: (index: number) => void;
}) {
  const [focused, setFocused] = useState(-1);
  const names = byHome(sitters, [...who]).flatMap((group) => group.who.map((index) => ({ index, home: group.name })));
  const list = names.map(({ index, home }) => {
    const seen = shown || focused === index;
    return (
      <View key={index} style={seen ? !shown && [styles.focused, { top: top + 110, backgroundColor: ground }] : styles.unseen}>
        <Press label={`${sitters[index]!.name}，${home}`} onFocus={() => setFocused(index)} onBlur={() => setFocused((now) => (now === index ? -1 : now))} onPress={() => onOpen(index)}>
          <Text style={[HILL_TYPE.name, { color: ink }]}>{sitters[index]!.name}</Text>
        </Press>
      </View>
    );
  });
  if (!shown) return <View style={styles.over}>{list}</View>;
  return (
    <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: ground }]} contentContainerStyle={[styles.names, { paddingTop: top + 130 }]}>
      {list}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  over: { position: "absolute", top: 0, left: 0, right: 0, pointerEvents: "box-none" },
  unseen: { position: "absolute", top: 0, left: 0, width: 1, height: 1, overflow: "hidden" },
  focused: { position: "absolute", left: 22, paddingHorizontal: 12 },
  names: { flexDirection: "row", flexWrap: "wrap", columnGap: 26, paddingHorizontal: 22, paddingBottom: 160 },
});
