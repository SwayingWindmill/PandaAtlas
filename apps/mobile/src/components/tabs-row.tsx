import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/text";
import { selectionHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/** Ways to see the same list; the one in use is underlined. */
export function TabsRow<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-gutter grow-0">
      <View role="radiogroup" accessibilityLabel={label} className="flex-row gap-6 px-gutter">
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={on}
              onPress={() => {
                selectionHaptic();
                onChange(option.value);
              }}
              className={cn("min-h-11 justify-center border-b-3 active:opacity-60", on ? "border-ink" : "border-transparent")}
            >
              <Text className={cn("font-strong", !on && "text-soft")}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
