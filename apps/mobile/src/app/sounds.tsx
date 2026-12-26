import * as WebBrowser from "expo-web-browser";
import { Pressable, View } from "react-native";

import { Icon } from "@/components/icons";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { PANDA_SOUND_CLIPS } from "@/features/sounds/catalog";
import { useSoundPlayer } from "@/features/sounds/use-sound-player";
import { cn } from "@/lib/utils";

export default function SoundsScreen() {
  const player = useSoundPlayer("panda-twittering");
  return (
    <Page title="听熊猫叫">
      {PANDA_SOUND_CLIPS.map((clip) => {
        const active = player.activeId === clip.id;
        const playing = active && player.isPlaying;
        const heard = active ? player.progress * clip.waveform.length : 0;
        return (
          <View key={clip.id} className="pb-9">
            <Pressable
              role="button"
              accessibilityLabel={`${playing ? "停下" : "听"}${clip.title}`}
              aria-selected={playing}
              onPress={() => player.toggle(clip.id)}
              className="active:opacity-60"
            >
              <View className="flex-row items-center justify-between gap-4">
                <Text variant="title" className="min-w-0 flex-1">{clip.title}</Text>
                <Icon name={playing ? "pause" : "play"} size={30} />
              </View>
              <View className="h-20 flex-row items-center justify-between" aria-hidden>
                {clip.waveform.map((height, index) => (
                  <View key={index} className={cn("w-2.5 rounded-full", index < heard ? "bg-ink" : "bg-ground")} style={{ height: height * 3 }} />
                ))}
              </View>
              <Text>{clip.description}</Text>
            </Pressable>
            <Text role="link" variant="footnote" className="pt-1 underline" onPress={() => void WebBrowser.openBrowserAsync(clip.pageUrl)}>
              {`${clip.artist}，${clip.license}`}
            </Text>
          </View>
        );
      })}
    </Page>
  );
}
