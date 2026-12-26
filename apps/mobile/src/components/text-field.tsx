import type { ComponentProps } from "react";
import { TextInput } from "react-native";

import { cn } from "@/lib/utils";
import { useColors } from "@/lib/theme";

/** A line to write on. */
export function TextField({ className, style, ...props }: ComponentProps<typeof TextInput>) {
  const { soft, ink } = useColors();
  return (
    <TextInput
      placeholderTextColor={soft}
      selectionColor={ink}
      className={cn("min-h-15 border-b-2 border-ink py-3 font-strong text-headline text-ink outline-none", className)}
      style={style}
      {...props}
    />
  );
}
