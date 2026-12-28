import { use } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/text";
import { selectionHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

import { OnPhoto } from "./page";

/** Ways to see the same list; the one in use is filled. */
export function TabsRow<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const onPhoto = use(OnPhoto);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-gutter grow-0">
      <View role="radiogroup" accessibilityLabel={label} className="flex-row gap-1 px-4">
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
              className={cn("min-h-11 justify-center rounded-pill px-4 active:opacity-60", on && (onPhoto ? "bg-white" : "bg-ink"))}
            >
              <Text className={cn("font-strong", onPhoto ? (on ? "text-black" : "text-white") : on ? "text-page" : "text-soft")}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
