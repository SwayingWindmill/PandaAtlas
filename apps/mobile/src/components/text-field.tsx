import type { ComponentProps } from "react";
import { TextInput } from "react-native";

import { cn } from "@/lib/utils";
import { usePageColors } from "@/lib/theme";

/** A line to write on. */
export function TextField({ className, style, ...props }: ComponentProps<typeof TextInput>) {
  const { secondaryLabel, tint } = usePageColors();
  return (
    <TextInput
      placeholderTextColor={secondaryLabel}
      selectionColor={tint}
      className={cn("min-h-15 border-b-2 border-foreground py-3 font-strong text-headline text-foreground outline-none", className)}
      style={style}
      {...props}
    />
  );
}
