import { useQuery } from "@tanstack/react-query";
import { DOUBT_WORDS, RELATION_WORDS, type Relative, type Relation } from "@zhipanda/my-panda";
import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { StyleSheet, Text, View } from "react-native";

import { HILL_TYPE } from "@/design/hill-type";
import { useFollowPanda } from "@/features/engagement/favorites";
import { profileQueryOptions } from "@/features/pandas/profile";

import type { Ground } from "@/design/ground";
import { HillPhoto } from "./hill-photo";
import { PICTURES } from "./pictures";
import { shortPlace } from "./places";
import { Press, PressWords } from "./press";
import { Standing } from "./standing";
import { storyOf } from "./story";

const PHOTOS_SHOWN = 6;
const NEAREST: readonly Relation[] = ["mother", "father", "twin", "daughter", "son", "child"];

const relationOf = (relative: Pick<Relative, "relation" | "doubt">) =>
  `${RELATION_WORDS.zh[relative.relation]}${relative.doubt ? `（${DOUBT_WORDS.zh[relative.doubt]}）` : ""}`;

/** Those with a picture stand on the ridge, closest family first; the others are named below. */
export function familyOf(relatives: readonly Relative[]): { standing: Relative[]; named: Relative[] } {
  const rank = (relative: Relative) => {
    const at = NEAREST.indexOf(relative.relation);
    return at === -1 ? NEAREST.length : at;
  };
  const sorted = [...relatives].sort((a, b) => rank(a) - rank(b));
  const standing = sorted.filter((relative) => PICTURES[relative.slug]).slice(0, 4);
  return { standing, named: sorted.filter((relative) => !standing.includes(relative)) };
}

function Family({ relatives, tone, ink, onOpen }: { relatives: Relative[]; tone: string; ink: string; onOpen: (slug: string) => void }) {
  const { standing, named } = familyOf(relatives);
  return (
    <>
      {standing.length > 0 ? (
        <Standing
          pandas={standing.map(({ id, slug, name, ...relative }) => {
            const detail = relationOf(relative);
            return { id, slug, name, detail, label: `${detail}${name}` };
          })}
          tone={tone}
          ink={ink}
          onPress={({ slug }) => onOpen(slug)}
        />
      ) : null}
      {named.length > 0 ? (
        <View style={[styles.named, standing.length > 0 && { backgroundColor: tone, paddingTop: 0 }]}>
          {named.slice(0, 12).map((relative) => (
            <Press key={relative.id} role="link" label={`${relationOf(relative)}${relative.name}`} onPress={() => onOpen(relative.slug)}>
              <Text style={[HILL_TYPE.body, { color: ink }]}>
                {relationOf(relative)} <Text style={HILL_TYPE.action}>{relative.name}</Text>
              </Text>
            </Press>
          ))}
        </View>
      ) : null}
    </>
  );
}

/** Birthdays and news of a followed panda come as notifications once the fan has signed in. */
function FollowWords({ pandaId, slug, name, ink }: { pandaId: string; slug: string; name: string; ink: string }) {
  const { following, toggle } = useFollowPanda(pandaId, slug);
  return <PressWords label={following ? `不再关注${name}` : `关注${name}的消息`} color={ink} onPress={toggle} />;
}

/** Everything known about one panda, on the hill it sits on. */
export function StoryPage({ slug, ground, now, onOpen, stream }: {
  slug: string;
  ground: Ground;
  now: Date;
  onOpen: (slug: string) => void;
  /** Where its home can be watched live. */
  stream?: string | null;
}) {
  const { data: profile, isError, refetch } = useQuery(profileQueryOptions(slug));
  const { tones, ink } = ground;
  if (!profile) {
    return (
      <View style={styles.page}>
        <Text style={[HILL_TYPE.story, styles.text, { color: ink }]}>{isError ? "它的故事暂时没读出来。" : "正在想它的故事"}</Text>
        {isError ? (
          <View style={styles.text}>
            <PressWords label="再试一次" color={tones[0]} fill={ink} onPress={() => void refetch()} />
          </View>
        ) : null}
      </View>
    );
  }
  const photos = profile.photos.slice(0, PHOTOS_SHOWN);
  const familyTone = profile.relatives.some((relative) => PICTURES[relative.slug]) ? 1 : 0;
  const toneAt = (step: number) => tones[step % 3]!;
  const last = toneAt(familyTone + photos.length);
  const venue = profile.status === "alive" && profile.home?.slug ? profile.venues[profile.home.slug] : undefined;
  const params = { slug: profile.slug };
  const go = (href: Href) => () => router.push(href);
  return (
    <View style={styles.page}>
      <View style={styles.paragraphs}>
        {storyOf(profile, now).map((paragraph) => (
          <Text key={paragraph} style={[HILL_TYPE.story, styles.text, { color: ink }]}>
            {paragraph}
          </Text>
        ))}
        {profile.memories.map((memory) => (
          <Text key={memory.key} style={[HILL_TYPE.story, styles.text, { color: ink }]}>
            {memory.text}
          </Text>
        ))}
      </View>
      {profile.relatives.length > 0 ? <Family relatives={profile.relatives} tone={toneAt(1)} ink={ink} onOpen={onOpen} /> : null}
      {photos.map((photo, index) => (
        <HillPhoto key={photo.id} url={photo.url} label={`${profile.name}的照片`} credit={photo.credit} above={toneAt(familyTone + index)} below={toneAt(familyTone + index + 1)} ink={ink} />
      ))}
      <View style={[styles.more, { backgroundColor: last }]}>
        {stream ? <PressWords role="link" label="看直播" color={ink} onPress={() => void WebBrowser.openBrowserAsync(stream)} /> : null}
        {profile.status !== "deceased" ? <FollowWords pandaId={profile.id} slug={profile.slug} name={profile.name} ink={ink} /> : null}
        {venue && profile.home ? (
          <PressWords role="link" label={`去${shortPlace(profile.home.name)}看它`} color={ink} onPress={go({ pathname: "/institutions/[slug]", params: { slug: venue } })} />
        ) : null}
        <PressWords role="link" label={`把${profile.name}发给朋友`} color={ink} onPress={go({ pathname: "/pandas/[slug]/share", params })} />
        {profile.sources.length > 0 ? (
          <View style={styles.sources}>
            <Text style={[HILL_TYPE.small, { color: ink }]}>资料来自</Text>
            {[...new Map(profile.sources.map((source) => [source.publisher || source.title, source]))].map(([publisher, source]) => (
              <Press key={source.id} role="link" style={styles.within} label={`来源，${publisher}`} onPress={() => void WebBrowser.openBrowserAsync(source.url)}>
                <Text numberOfLines={2} style={[HILL_TYPE.small, styles.source, { color: ink }]}>{publisher}</Text>
              </Press>
            ))}
          </View>
        ) : null}
        <PressWords role="link" label="哪里写错了" color={ink} onPress={go({ pathname: "/pandas/[slug]/correct", params })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%" },
  paragraphs: { gap: 20, paddingBottom: 28 },
  text: { paddingHorizontal: 22 },
  named: { flexDirection: "row", flexWrap: "wrap", columnGap: 22, paddingHorizontal: 22, paddingBottom: 32 },
  more: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 170 },
  sources: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, paddingTop: 24 },
  within: { maxWidth: "100%" },
  source: { textDecorationLine: "underline" },
});
