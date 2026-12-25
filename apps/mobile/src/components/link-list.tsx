import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, View } from "react-native";

import { Chevron } from "@/components/grouped-list";
import { Icon } from "@/components/icon";
import { ExternalLink, type LucideIcon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { HAIRLINE } from "@/lib/surface";

export type LinkItem = {
  label: string;
  icon?: LucideIcon;
  /** What waits behind it: "3 条未读". */
  note?: string;
} & ({ href: Href; url?: undefined } | { url: string; href?: undefined });

/** Where else to go, in large type with a hairline between, at the foot of a page. */
export function LinkList({ links }: { links: readonly LinkItem[] }) {
  return (
    <View>
      {links.map(({ label, icon, note, href, url }, index) => (
        <Pressable
          key={label}
          role="link"
          accessibilityLabel={note ? `${label}，${note}` : label}
          accessibilityHint={url ? "在浏览器中打开" : undefined}
          onPress={() => (url === undefined ? router.push(href) : void WebBrowser.openBrowserAsync(url))}
          className="flex-row items-center justify-between gap-row border-border py-inset active:opacity-60"
          style={{ borderTopWidth: index > 0 ? HAIRLINE : 0 }}
        >
          {icon ? <Icon icon={icon} size="title3" strokeWidth={2} /> : null}
          <Text variant="title" role="none" className="min-w-0 flex-1">
            {label}
          </Text>
          {note ? <Text variant="subheadline" className="text-muted-foreground tabular-nums">{note}</Text> : null}
          {url ? <Icon icon={ExternalLink} size="footnote" tone="tertiary" strokeWidth={2} /> : <Chevron />}
        </Pressable>
      ))}
    </View>
  );
}
