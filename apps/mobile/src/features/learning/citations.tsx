import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";

import { Text } from "@/components/ui/text";

/** Where a text gets its facts, numbered as the text refers to them. */
export function Citations({ items }: { items: readonly { title: string; publisher?: string; url: string | null }[] }) {
  if (items.length === 0) return null;
  return (
    <View className="gap-2 pt-10">
      <Text variant="footnote">这些话的出处</Text>
      {items.map(({ title, publisher, url }, index) => (
        <Text key={`${title}-${index}`} variant="footnote" role={url ? "link" : undefined} className={url ? "underline" : undefined} onPress={url ? () => void WebBrowser.openBrowserAsync(url) : undefined}>
          {`${index + 1} ${title}${publisher ? `，${publisher}` : ""}`}
        </Text>
      ))}
    </View>
  );
}
