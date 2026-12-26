import { useQuery } from "@tanstack/react-query";
import { type Href, router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Icon } from "@/components/icons";
import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Sources } from "@/components/sources";
import { Text } from "@/components/ui/text";
import { Title, Words } from "@/components/words";
import { useFollowPanda } from "@/features/engagement/favorites";
import { chooseMyPanda, useMyPanda, useNow, useToday } from "@/features/my-panda/store";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { HERO_FLOOR, Hero } from "@/features/portraits/hero";
import { PandaPhoto } from "@/features/portraits/panda-photo";
import { Photo } from "@/features/portraits/photo";
import { clockLine, shortPlace } from "@/features/roster/places";
import { hasPicture, rosterQueryOptions } from "@/features/roster/roster";
import { pandaCoverQueryOptions } from "@/lib/covers";
import { successHaptic } from "@/lib/haptics";

import { type Action, Actions } from "./actions";
import { Family } from "./family";
import { Figures } from "./figures";
import { PhotoGreeting } from "./photo-greeting";
import { type Profile, profileQueryOptions } from "./profile";
import { storyOf } from "./story";

const PHOTOS_SHOWN = 6;

function Doing({ profile, stream }: { profile: Profile; stream: string | null }) {
  const { following, toggle } = useFollowPanda(profile.id, profile.slug);
  const { slug, name, home, status } = profile;
  const venue = status === "alive" && home?.slug ? profile.venues[home.slug] : undefined;
  const items: Action[] = [
    ...(stream ? [{ icon: "live", label: "看直播", url: stream } as const] : []),
    // Who followed it while it lived can still stop.
    ...(status === "deceased" && !following ? [] : [{ icon: "heart", label: following ? "已关注" : "关注", said: following ? `不再关注${name}` : `关注${name}的消息`, on: following, onPress: toggle } as const]),
    ...(venue && home ? [{ icon: "pin", label: "去看它", said: `去${shortPlace(home.name)}看它`, href: { pathname: "/institutions/[slug]", params: { slug: venue } } } as const] : []),
    { icon: "send", label: "发给朋友", said: `把${name}发给朋友`, href: { pathname: "/pandas/[slug]/share", params: { slug } } },
  ];
  return <Actions items={items} />;
}

function Story({ profile }: { profile: Profile }) {
  const { slug, name } = profile;
  const today = useToday();
  const painted = hasPicture(profile);
  const { data: cover } = useQuery({ ...pandaCoverQueryOptions(profile.id), enabled: !painted });
  // The photo at the top is not shown a second time.
  const photos = profile.photos.filter(({ url }) => painted || url !== cover).slice(0, PHOTOS_SHOWN);
  const [gone, setGone] = useState(0);
  const correct: Href = { pathname: "/pandas/[slug]/correct", params: { slug } };
  return (
    <>
      {photos.length > gone ? (
        <View className="-mx-gutter">
          {photos.map((photo) => <Photo key={photo.id} url={photo.url} label={`${name}的照片`} credit={photo.credit} onGone={() => setGone((count) => count + 1)} />)}
        </View>
      ) : null}
      <View className="gap-4 pt-6 pb-9">
        {storyOf(profile).map((paragraph) => <Text key={paragraph} selectable variant="readingBody">{paragraph}</Text>)}
        {(profile.memoriesDay === today ? profile.memories : []).map((memory) => <Text key={memory.key} variant="readingBody">{memory.text}</Text>)}
      </View>
      {profile.relatives.length > 0 ? (
        <View className="-mx-gutter pb-9">
          <Title icon="twig" className="px-gutter pb-4">{`${name}的家人`}</Title>
          <Family relatives={profile.relatives} />
        </View>
      ) : null}
      {profile.sources.length > 0 ? (
        <View className="pt-4">
          <Sources sources={[...new Map(profile.sources.map((source) => [source.publisher || source.title, source.url]))].map(([name, url]) => ({ name, url }))} />
        </View>
      ) : null}
      {painted ? <Text variant="footnote" className="pt-3 text-soft">{`最上面的${name}是电脑照着它的照片画的。`}</Text> : null}
      <Text role="link" variant="footnote" className="self-start pt-3 pb-14 underline" onPress={() => router.push(correct)}>哪里写错了</Text>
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
      <Page title="没找到这只熊猫">
        <Words main label="看看所有熊猫" onPress={() => router.dismissTo("/pandas")} />
      </Page>
    );
  }
  const painted = hasPicture({ slug });
  const id = profile?.id ?? listed?.id;
  const figured = living && (profile?.birthDoubt ? { ...living, birthDate: null } : living);
  const clock = living?.home?.timeZone ? `${living.home.name} ${clockLine(now.getTime(), living.home.timeZone)}` : null;
  const isMine = mine?.panda?.slug === slug;
  return (
    <Page
      alone
      signs={<IconButton icon="find" label="找熊猫" href="/search" />}
      photo={name && id && !painted ? <PandaPhoto id={id} name={name} letter={200} /> : undefined}
      cover={name && !painted ? { floor: 0, content: <PhotoGreeting id={id} name={name} line={clock} panda={figured} now={now} /> } : name ? {
        floor: HERO_FLOOR + (living ? 116 : 20),
        content: (
          <>
            <Hero slug={slug} name={name} />
            {living ? (
              <View className="gap-4 pt-4 pb-5">
                {clock ? (
                  <View className="flex-row items-center gap-2 px-gutter">
                    <Icon name="pin" size={22} />
                    <Text variant="footnote" className="tabular-nums">{clock}</Text>
                  </View>
                ) : null}
                <Figures panda={figured ?? living} now={now} />
              </View>
            ) : <View className="h-5" />}
          </>
        ),
      } : undefined}
    >
      <View className="-mx-gutter">
        {profile ? <Doing profile={profile} stream={living?.home?.stream ?? null} /> : <View className="h-6" />}
      </View>
      {living && mine && !isMine ? (
        <View className="pb-6">
          <Words
            main
            wide
            icon="paw"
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
