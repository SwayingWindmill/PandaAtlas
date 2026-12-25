import { Pressable } from "react-native";

import { Icon } from "@/components/icon";
import type { LucideIcon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";
import { cn } from "@/lib/utils";

/** A capsule on a dark stage: pink for the one thing to do, a pale wash for the rest. */
export function StageButton({
  label,
  accessibilityLabel,
  icon,
  primary = false,
  ringed = false,
  disabled = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  icon?: LucideIcon;
  primary?: boolean;
  /** Already chosen: the pink becomes a ring. */
  ringed?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-12 flex-row items-center justify-center gap-2 rounded-pill px-6 active:opacity-70",
        ringed ? "border-2 border-pink" : primary ? "bg-pink" : "bg-on-media/15",
        disabled && "opacity-50",
      )}
      style={{ borderCurve: "continuous" }}
    >
      {icon ? <Icon icon={icon} size="subhead" tone="onMedia" color={primary ? semantic.color.light.label : undefined} strokeWidth={2.2} /> : null}
      <Text variant="headline" role="none" className={primary ? "text-black" : "text-on-media"}>
        {label}
      </Text>
    </Pressable>
  );
}
