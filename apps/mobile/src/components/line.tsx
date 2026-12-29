import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

/** One of a list of ways to go. */
export function Line({ label, said, icon, detail, href, url, onPress, first = false, children }: {
  label: string;
  /** What a screen reader says, where the label alone does not tell what it is about. */
  said?: string;
  icon?: IconName;
  detail?: string | null;
  href?: Href;
  url?: string;
  onPress?: () => void;
  first?: boolean;
  /** What stands before the words. */
  children?: ReactNode;
}) {
  return (
    <Pressable
      role={href || url ? "link" : "button"}
      accessibilityLabel={said ?? (detail ? `${label}，${detail}` : label)}
      onPress={url ? () => void WebBrowser.openBrowserAsync(url) : href ? () => router.push(href) : onPress}
      className={cn("min-h-15 flex-row items-center gap-4 py-3.5 active:opacity-60", !first && "border-t border-line")}
    >
      {icon ? <Icon name={icon} size={28} /> : null}
      {children}
      <View className="min-w-0 flex-1">
        <Text className="font-strong">{label}</Text>
        {detail ? <Text variant="footnote" className="text-soft">{detail}</Text> : null}
      </View>
      <Icon name="go" size={20} />
    </Pressable>
  );
}
