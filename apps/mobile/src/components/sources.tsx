import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";

/** Where a page has its facts from: how many there are, and all of them for who asks. */
export function Sources({ sources }: { sources: readonly { name: string; url: string }[] }) {
  const [open, setOpen] = useState(false);
  if (sources.length === 0) return null;
  return (
    <View>
      <Pressable role="button" aria-expanded={open} onPress={() => setOpen(!open)} className="min-h-12 justify-center self-start active:opacity-60">
        <Text variant="footnote" className="underline">{`资料来自 ${sources.length} 处`}</Text>
      </Pressable>
      {open
        ? sources.map(({ name, url }) => (
            <Text key={url} role="link" variant="footnote" accessibilityLabel={`来源，${name}`} className="py-2 underline" onPress={() => void WebBrowser.openBrowserAsync(url)}>
              {name}
            </Text>
          ))
        : null}
    </View>
  );
}
