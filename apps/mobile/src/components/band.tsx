import type { ReactNode } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";

import { cn } from "@/lib/utils";

/** A stripe of colour behind part of a page. On a tablet the page is a column, and the stripe still runs from edge to edge. */
export function Band({ className, tone = "bg-ground", style, children }: { className?: string; tone?: string; style?: ViewProps["style"]; children?: ReactNode }) {
  return (
    <View className={className} style={style}>
      <View className={cn("absolute inset-y-0", tone)} style={styles.wide} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ wide: { left: -1000, right: -1000 } });
