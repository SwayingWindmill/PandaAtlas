import { useQuery } from "@tanstack/react-query";
import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";

import { Band } from "@/components/band";
import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { useFollowPanda } from "@/features/engagement/favorites";
import { chooseMyPanda, useMyPanda, useNow } from "@/features/my-panda/store";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { Hero } from "@/features/portraits/hero";
import { Photo } from "@/features/portraits/photo";
import { clockLine, shortPlace } from "@/features/roster/places";
import { hasPicture, rosterQueryOptions } from "@/features/roster/roster";
import { successHaptic } from "@/lib/haptics";

import { type Action, Actions } from "./actions";
import { Family } from "./family";
import { Figures } from "./figures";
import { type Profile, profileQueryOptions } from "./profile";
import { storyOf } from "./story";

const PHOTOS_SHOWN = 6;

function Doing({ profile, stream }: { profile: Profile; stream: string | null }) {
  const { following, toggle } = useFollowPanda(profile.id, profile.slug);
  const { slug, name, home, status } = profile;
  const venue = status === "alive" && home?.slug ? profile.venues[home.slug] : undefined;
  const items: Action[] = [
    ...(stream ? [{ icon: "live", label: "看直播", url: stream } as const] : []),
    ...(status === "deceased" ? [] : [{ icon: "heart", label: following ? "已关注" : "关注", said: following ? `不再关注${name}` : `关注${name}的消息`, on: following, onPress: toggle } as const]),
    ...(venue && home ? [{ icon: "pin", label: "去看它", said: `去${shortPlace(home.name)}看它`, href: { pathname: "/institutions/[slug]", params: { slug: venue } } } as const] : []),
    { icon: "send", label: "发给朋友", said: `把${name}发给朋友`, href: { pathname: "/pandas/[slug]/share", params: { slug } } },
  ];
  return <Actions items={items} />;
}

function Story({ profile }: { profile: Profile }) {
  const { slug, name } = profile;
  const photos = profile.photos.slice(hasPicture(profile) ? 0 : 1, PHOTOS_SHOWN);
  const correct: Href = { pathname: "/pandas/[slug]/correct", params: { slug } };
  return (
    <>
      <View className="gap-4 pt-2 pb-9">
        {storyOf(profile).map((paragraph) => <Text key={paragraph} selectable variant="readingBody">{paragraph}</Text>)}
        {profile.memories.map((memory) => <Text key={memory.key} variant="readingBody">{memory.text}</Text>)}
      </View>
      {profile.relatives.length > 0 ? (
        <View className="-mx-gutter pb-9">
          <Text variant="title" className="px-gutter pb-3">{`${name}的家人`}</Text>
          <Family relatives={profile.relatives} />
        </View>
      ) : null}
      {photos.length > 0 ? (
        <View className="-mx-gutter">
          <Text variant="title" className="px-gutter pb-4">照片</Text>
          {photos.map((photo) => <Photo key={photo.id} url={photo.url} label={`${name}的照片`} credit={photo.credit} />)}
        </View>
      ) : null}
      {profile.sources.length > 0 ? (
        <View className="pt-4">
          <Text variant="footnote" className="text-soft">资料来自</Text>
          <View className="flex-row flex-wrap gap-x-5">
            {[...new Map(profile.sources.map((source) => [source.publisher || source.title, source]))].map(([publisher, source]) => (
              <Text key={source.id} role="link" variant="footnote" accessibilityLabel={`来源，${publisher}`} numberOfLines={2} className="py-2 underline" onPress={() => void WebBrowser.openBrowserAsync(source.url)}>
                {publisher}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
      <Text role="link" variant="footnote" className="self-start py-3 underline" onPress={() => router.push(correct)}>哪里写错了</Text>
    </>
  );
}

/** One panda: how it looks, what can be done with it, and everything known about it. */
export function PandaPage({ slug }: { slug: string }) {
  const now = useNow();
  const { data: profile, isError, refetch } = useQuery(profileQueryOptions(slug));
  const { data: pandas } = useQuery(pandaIndexQueryOptions());
  const { data: roster } = useQuery(rosterQueryOptions());
  const mine = useMyPanda();
  const listed = pandas?.find((panda) => panda.slug === slug);
  const living = roster?.find((panda) => panda.slug === slug);
  const name = profile?.name ?? listed?.name;
  if (pandas && !listed && !profile && isError) {
    return (
      <Page title="这里没有这只熊猫">
        <Words main label="看看所有熊猫" onPress={() => router.dismissTo("/pandas")} />
      </Page>
    );
  }
  const cover = profile && !hasPicture({ slug }) ? profile.photos[0] : undefined;
  const isMine = mine?.panda?.slug === slug;
  return (
    <Page signs={<IconButton icon="find" label="找熊猫" href="/search" />}>
      <View className="-mx-gutter">
        {name ? <Hero slug={slug} name={name} /> : null}
        {cover ? <Photo url={cover.url} label={`${name}的照片`} credit={cover.credit} /> : null}
        {living ? (
          <Band>
            {living.home?.timeZone ? <Text className="px-gutter pt-3 pb-3 tabular-nums">{`${living.home.name} ${clockLine(now.getTime(), living.home.timeZone)}`}</Text> : null}
            <Figures panda={profile?.birthDoubt ? { ...living, birthDate: null } : living} now={now} />
          </Band>
        ) : null}
        {profile ? <Doing profile={profile} stream={living?.home?.stream ?? null} /> : <View className="h-6" />}
      </View>
      {living && hasPicture(living) && mine && !isMine ? (
        <View className="pb-6">
          <Words
            main
            label="选它做我的熊猫"
            onPress={() => {
              successHaptic();
              chooseMyPanda(living);
              router.dismissTo("/");
            }}
          />
        </View>
      ) : null}
      {profile ? <Story profile={profile} /> : isError ? <LoadFailed message="它的故事暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在想它的故事</Text>}
    </Page>
  );
}
