import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Text } from "@/components/ui/text";

export interface Action {
  icon: IconName;
  label: string;
  /** What a screen reader says, where the label is short. */
  said?: string;
  href?: Href;
  url?: string;
  onPress?: () => void;
  on?: boolean;
}

/** What can be done with a panda, in one row. */
export function Actions({ items }: { items: readonly Action[] }) {
  return (
    <View className="flex-row justify-around px-2 py-4">
      {items.map(({ icon, label, said, href, url, onPress, on }) => (
        <Pressable
          key={icon}
          role={href || url ? "link" : "button"}
          accessibilityLabel={said ?? label}
          aria-pressed={on}
          onPress={url ? () => void WebBrowser.openBrowserAsync(url) : href ? () => router.push(href) : onPress}
          className="min-w-19 items-center gap-1.5 py-2 active:opacity-60"
        >
          <Icon name={icon} size={28} filled={on} />
          <Text variant="footnote" className="font-strong">
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
