import { type ComponentProps } from "react";
import { TextInput, View } from "react-native";
import { useCSSVariable } from "uniwind";

import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

/** A mainland mobile field: TextField's surface with a fixed +86 before the number, as codes go only there. */
export function PhoneField({ className, ...props }: ComponentProps<typeof TextInput>) {
  const muted = String(useCSSVariable("--color-muted-foreground"));
  return (
    <View
      className={cn("min-h-12 flex-row items-center gap-3 rounded-group bg-card px-inset", className)}
      style={{ borderCurve: "continuous" }}
    >
      <Text variant="body" accessibilityElementsHidden importantForAccessibility="no">
        +86
      </Text>
      <View className="h-5 bg-border" style={{ width: 1 }} />
      <TextInput
        placeholder="手机号"
        accessibilityLabel="手机号"
        placeholderTextColor={muted}
        keyboardType="phone-pad"
        inputMode="tel"
        textContentType="telephoneNumber"
        autoComplete="tel"
        maxLength={13}
        className="min-w-0 flex-1 py-row text-body text-foreground"
        {...props}
      />
    </View>
  );
}
