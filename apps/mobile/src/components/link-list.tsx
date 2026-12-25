import { type Href, router } from "expo-router";
import { Pressable, View } from "react-native";

import { Chevron } from "@/components/grouped-list";
import { Text } from "@/components/ui/text";
import { HAIRLINE } from "@/lib/surface";

/** Where else to go, in large type with a hairline between, at the foot of a page. */
export function LinkList({ links }: { links: readonly { label: string; href: Href }[] }) {
  return (
    <View>
      {links.map(({ label, href }, index) => (
        <Pressable
          key={label}
          role="link"
          accessibilityLabel={label}
          onPress={() => router.push(href)}
          className="flex-row items-center justify-between border-border py-inset active:opacity-60"
          style={{ borderTopWidth: index > 0 ? HAIRLINE : 0 }}
        >
          <Text variant="title" role="none">
            {label}
          </Text>
          <Chevron />
        </Pressable>
      ))}
    </View>
  );
}
