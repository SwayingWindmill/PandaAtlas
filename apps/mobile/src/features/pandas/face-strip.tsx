import { FlatList, useWindowDimensions } from "react-native";

import { FACE_CELL, Face, type FaceLook } from "@/features/pandas/face";
import type { PandaListItem } from "@/features/pandas/pandas";
import { GUTTER, PAGE_MAX_WIDTH } from "@/lib/surface";

/** A row of faces to look through sideways, as wide as the window. Only those near the screen are drawn. */
export function FaceStrip({
  pandas,
  label,
  onDark,
  look,
}: {
  pandas: readonly PandaListItem[];
  label: string;
  onDark?: boolean;
  look: (panda: PandaListItem) => FaceLook;
}) {
  const { width } = useWindowDimensions();
  // The row starts at the column and runs on to the edge of the window.
  const edge = Math.max(GUTTER, (width - PAGE_MAX_WIDTH) / 2 + GUTTER);
  return (
    <FlatList
      horizontal
      data={pandas}
      keyExtractor={(panda) => panda.id}
      initialNumToRender={Math.ceil(width / FACE_CELL) + 1}
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      contentContainerClassName="gap-stack-tight"
      contentContainerStyle={{ paddingHorizontal: edge }}
      renderItem={({ item }) => <Face id={item.id} slug={item.slug} name={item.name} onDark={onDark} {...look(item)} />}
    />
  );
}
