import { Pressable } from "react-native";

import { Icon } from "@/components/icon";
import type { LucideIcon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";
import { cn } from "@/lib/utils";

/** A capsule on a dark stage: pink for the one thing to do, a pale wash for the rest. */
export function StageButton({ label, icon, primary = false, onPress }: { label: string; icon?: LucideIcon; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      className={cn(
        "min-h-12 flex-row items-center justify-center gap-2 rounded-pill px-6 active:opacity-70",
        primary ? "bg-pink" : "bg-on-media/15",
      )}
      style={{ borderCurve: "continuous" }}
    >
      {icon ? <Icon icon={icon} size="subhead" color={primary ? semantic.color.light.label : undefined} strokeWidth={2.2} /> : null}
      <Text variant="headline" role="none" className={primary ? "text-black" : "text-on-media"}>
        {label}
      </Text>
    </Pressable>
  );
}
