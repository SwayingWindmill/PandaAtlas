import type { ReactNode } from "react";
import { type AccessibilityRole, Pressable, type StyleProp, Text, type ViewStyle } from "react-native";

import { HILL_TYPE } from "@/design/hill-type";

/** Words to press. Filled ones are the main thing to do on the screen. */
export function PressWords({ label, onPress, color, fill, quiet = false, role = "button", accessibilityLabel }: {
  label: string;
  onPress: () => void;
  color: string;
  fill?: string;
  quiet?: boolean;
  role?: AccessibilityRole;
  accessibilityLabel?: string;
}) {
  return (
    <Press onPress={onPress} role={role} label={accessibilityLabel ?? label} style={fill ? { backgroundColor: fill, borderRadius: 26, paddingHorizontal: 22, height: 52 } : { height: 52 }}>
      <Text style={[HILL_TYPE.action, { color, opacity: quiet ? 0.6 : 1 }]}>{label}</Text>
    </Press>
  );
}

export function Press({ onPress, onFocus, onBlur, role = "button", label, selected, checked, style, children }: {
  onPress: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  role?: AccessibilityRole;
  label: string;
  selected?: boolean;
  checked?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      aria-selected={selected}
      aria-checked={checked}
      onPress={onPress}
      onFocus={onFocus}
      onBlur={onBlur}
      hitSlop={4}
      style={({ pressed }) => [{ minHeight: 48, minWidth: 48, justifyContent: "center", transform: [{ scale: pressed ? 0.94 : 1 }] }, style]}
    >
      {children}
    </Pressable>
  );
}
