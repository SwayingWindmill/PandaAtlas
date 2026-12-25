import type { ReactNode } from "react";
import { ScrollView } from "react-native";

/** One row in a page column that scrolls sideways, out to the edges of the screen. */
export function SideStrip({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      className="-mx-gutter"
      contentContainerClassName="gap-stack-tight px-gutter"
    >
      {children}
    </ScrollView>
  );
}
