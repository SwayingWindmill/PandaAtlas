import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon } from "@/components/icon";
import { MapPin } from "@/components/icons";
import { PandaThumb } from "@/components/panda-thumb";
import { Text } from "@/components/ui/text";
import { openPanda } from "@/features/pandas/panda-row";
import type { Evidence } from "@/features/timeline/timeline";

import { type Memory, ownRecord } from "./on-this-day";

/** "出处 上野动物园" for a published source, or where the fan's own record comes from. */
export function sourceLine(memory: Memory, source: Pick<Evidence, "publisher"> | undefined): string | null {
  if (source) return `出处 ${source.publisher}`;
  return ownRecord(memory);
}

/** 少显示这只 for a panda, 少显示这里 for a place. */
export function lessLabel(memory: Memory): string {
  return memory.subject.kind === "panda" ? "少显示这只" : "少显示这里";
}

/** Opens what a memory is about: the panda's page, or the place's. */
export function openMemory(memory: Memory) {
  const { subject } = memory;
  if (subject.kind === "panda" && subject.slug) openPanda(subject.slug);
  else if (subject.kind === "place" && subject.slug) router.push({ pathname: "/places/[slug]", params: { slug: subject.slug } });
}

export function Thumb({ memory, size }: { memory: Memory; size: number }) {
  if (memory.subject.kind === "panda") return <PandaThumb pandaId={memory.subject.id} name={memory.subject.name} size={size} />;
  // A place has no cover: its bare pin in the photo's slot, so the rows still line up.
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Icon icon={MapPin} size="title3" />
    </View>
  );
}

/** "已少显示宝力" with 撤销, in the place of what changed, until the fan leaves the screen. */
export function UndoLine({ message, onUndo }: { message: string; onUndo: () => void }) {
  return (
    <View className="flex-row flex-wrap items-center gap-x-stack-tight px-inset" accessibilityLiveRegion="polite">
      <Text variant="footnote" className="text-muted-foreground">
        {message}
      </Text>
      <Pressable onPress={onUndo} role="button" accessibilityLabel={`撤销，${message}`} hitSlop={8} className="min-h-11 justify-center active:opacity-60">
        <Text variant="footnote" className="text-primary">
          撤销
        </Text>
      </Pressable>
    </View>
  );
}
