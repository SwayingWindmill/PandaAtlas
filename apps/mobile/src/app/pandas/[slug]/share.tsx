import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { isNight } from "@/design/sun";
import { track } from "@/features/analytics/analytics";
import { rosterQueryOptions, spotOf } from "@/features/roster/roster";
import { useNow } from "@/features/my-panda/store";
import { type Profile, profileQueryOptions } from "@/features/pandas/profile";
import { copyLink, shareCardImage, shareLink } from "@/features/pandas/share-card";
import { SharePicture } from "@/features/pandas/share-picture";

const GUTTER = 22;

function Share({ panda }: { panda: Profile }) {
  const picture = useRef<ComponentRef<typeof View>>(null);
  const { width } = useWindowDimensions();
  const now = useNow();
  const { data: roster } = useQuery(rosterQueryOptions());
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setSaid(null);
    track("share", { kind: "panda_card", slug: panda.slug });
    try {
      await shareCardImage(picture, panda.slug);
    } catch {
      setSaid("图没做出来，再试一次。");
    } finally {
      setBusy(false);
    }
  }
  const copy = () =>
    copyLink(panda.name, panda.slug).then(
      (copied) => setSaid(copied ? "链接复制好了。" : "没复制成。"),
      () => setSaid("没复制成。"),
    );

  return (
    <>
      <SharePicture
        panda={panda}
        night={isNight(now.getTime(), spotOf(roster?.find(({ slug }) => slug === panda.slug)))}
        now={now.getTime()}
        width={Math.min(width, 480) - GUTTER * 2}
        pictureRef={picture}
      />
      <View className="gap-1 pt-6">
        <Words main wide icon="send" label="发这张图" disabled={busy} onPress={() => void send()} />
        <View className="flex-row gap-x-6">
          <Words label="发链接" onPress={() => void shareLink(panda.name, panda.slug).catch(() => undefined)} />
          <Words label="复制链接" onPress={() => void copy()} />
        </View>
        {said ? <Text accessibilityLiveRegion="polite">{said}</Text> : null}
      </View>
    </>
  );
}

export default function ShareScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: panda, isError, refetch } = useQuery(profileQueryOptions(slug));
  return (
    <Page title="发给朋友">
      {panda ? <Share panda={panda} /> : isError ? <LoadFailed message="它的资料暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">它在摆姿势</Text>}
    </Page>
  );
}
