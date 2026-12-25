import type { ReactNode } from "react";
import { View } from "react-native";

import { PandaThumb } from "@/components/panda-thumb";
import { PressScale } from "@/components/press-scale";
import { Text } from "@/components/ui/text";
import { openPanda } from "@/features/pandas/panda-row";
import { cn } from "@/lib/utils";

export const FACE = 72;
const RING = 3;
/** The width of a face in a row that scrolls sideways. */
export const FACE_CELL = FACE + RING * 4;

/** A panda as fans know it: a round face with its name. The pink ring marks a birthday today. */
export function Face({
  id,
  slug,
  name,
  note,
  spoken,
  ringed = false,
  onDark = false,
  width = FACE_CELL,
  photo,
}: {
  id: string;
  slug: string;
  name: string;
  note?: string | null;
  spoken?: string;
  ringed?: boolean;
  /** Stands on black whatever the theme. */
  onDark?: boolean;
  width?: number;
  /** In place of the panda's cover. */
  photo?: ReactNode;
}) {
  return (
    <PressScale
      role="link"
      accessibilityLabel={spoken ?? [name, note].filter(Boolean).join("，")}
      onPress={() => openPanda(slug)}
      className="items-center gap-hair-gap"
      style={{ width }}
    >
      <View className={cn("rounded-full", ringed ? "border-pink" : "border-transparent")} style={{ borderWidth: RING, padding: RING }}>
        {photo ?? <PandaThumb pandaId={id} name={name} size={FACE} />}
      </View>
      <Text variant="subheadline" className={cn("text-center font-semibold", onDark && "text-on-media")} numberOfLines={1}>
        {name}
      </Text>
      {note ? (
        <Text variant="footnote" className={cn("text-center tabular-nums", onDark ? "text-on-media" : "text-muted-foreground")} numberOfLines={1}>
          {note}
        </Text>
      ) : null}
    </PressScale>
  );
}
