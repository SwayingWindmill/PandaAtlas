import { useQuery } from "@tanstack/react-query";
import { DOUBT_WORDS, dateLabel, momentTitle } from "@zhipanda/my-panda";
import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { type ReactNode, useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, OnPhoto, Page } from "@/components/page";
import { Sources } from "@/components/sources";
import { Text } from "@/components/ui/text";
import { Band, Title, Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { useFollowPanda } from "@/features/engagement/favorites";
import { chooseMyPanda, useMyPanda, useNow, useToday } from "@/features/my-panda/store";
import { newsQueryOptions } from "@/features/news/load";
import { isAbout } from "@/features/news/news";
import { NewsTold } from "@/features/news/told";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { PandaCover, useHero } from "@/features/portraits/cover";
import { Photo } from "@/features/portraits/photo";
import { shortPlace } from "@/features/roster/places";
import { type Panda, rosterQueryOptions } from "@/features/roster/roster";
import { pandaCoverQueryOptions } from "@/lib/covers";
import { successHaptic } from "@/lib/haptics";
import { useColors } from "@/lib/theme";

import { Facts } from "./facts";
import { Family } from "./family";
import { type Profile, profileQueryOptions } from "./profile";
import { storyOf } from "./story";

const PHOTOS_SHOWN = 6;

function Follow({ profile: { id, slug, name, status } }: { profile: Profile }) {
  const { following, toggle } = useFollowPanda(id, slug);
  // Who followed it while it lived can still stop.
  if (status === "deceased" && !following) return null;
  return <IconButton icon="heart" label={following ? `不再关注${name}` : `关注${name}的消息`} on={following} onPress={toggle} />;
}

/** What can be done with it. */
function Doing({ profile, living }: { profile: Profile; living: Panda | undefined }) {
  const mine = useMyPanda();
  const { slug, home, status } = profile;
  const venue = status === "alive" && home?.slug ? profile.venues[home.slug] : undefined;
  const visit: Href | null = venue ? { pathname: "/institutions/[slug]", params: { slug: venue } } : null;
  const place = home ? shortPlace(home.name) : "";
  const stream = living?.home?.stream;
  const free = living && mine && mine.panda?.slug !== slug;
  return (
    <View className="-mr-2 flex-row items-center gap-1 pt-6">
      <View className="flex-1 pr-3">
        {free ? (
          <Words
            main
            wide
            icon="paw"
            label="做我的熊猫"
            accessibilityLabel="选它做我的熊猫"
            onPress={() => {
              successHaptic();
              chooseMyPanda(living);
              router.dismissTo("/");
            }}
          />
        ) : visit ? <Words main wide icon="pin" label="去看它" accessibilityLabel={`去${place}看它`} href={visit} /> : null}
      </View>
      <OnPhoto value>
        <Follow profile={profile} />
        {stream ? <IconButton icon="live" label="看直播" onPress={() => void WebBrowser.openBrowserAsync(stream)} /> : null}
        {free && visit ? <IconButton icon="pin" label={`去${place}看它`} href={visit} /> : null}
      </OnPhoto>
    </View>
  );
}

/** What happened to it lately. */
function Lately({ slug }: { slug: string }) {
  const today = useToday();
  const { data } = useQuery(newsQueryOptions());
  const news = data?.filter((one) => isAbout(one, slug)) ?? [];
  if (news.length === 0) return null;
  return (
    <Band className="pb-4">
      <Title className="pb-4">近况</Title>
      {news.map((one) => <NewsTold key={one.id} news={one} slug={slug} today={today} />)}
    </Band>
  );
}

/** What happened to it, year by year, with its other photos in between. */
function Life({ profile }: { profile: Profile }) {
  const { name } = profile;
  const { ground } = useColors();
  const today = useToday();
  const { data: cover } = useQuery(pandaCoverQueryOptions(profile.id));
  // The photo at the top is not shown a second time.
  const layered = useHero(profile.slug) !== undefined;
  const photos = profile.photos.filter(({ url }) => layered || url !== cover).slice(0, PHOTOS_SHOWN);
  const [gone, setGone] = useState(0);
  const moments = profile.life.filter(({ kind }) => kind !== "lives" && kind !== "recorded");
  const memories = profile.memoriesDay === today ? profile.memories : [];
  if (moments.length === 0 && memories.length === 0 && photos.length <= gone) return null;
  const between = Math.max(1, Math.ceil(moments.length / Math.max(1, photos.length)));
  const shown = (index: number) => photos[index] ? <Photo key={photos[index].id} url={photos[index].url} label={`${name}的照片`} credit={photos[index].credit} onGone={() => setGone((count) => count + 1)} /> : null;
  const told: ReactNode[] = moments.map((moment, index) => {
    const year = moment.date?.slice(0, 4);
    return (
      <View key={moment.id} className="pb-8">
        {year && year !== moments[index - 1]?.date?.slice(0, 4) ? <Text variant="display" role="none" className="tabular-nums">{year}</Text> : null}
        <Text variant="headline">{momentTitle(moment.place ? { ...moment, place: { ...moment.place, name: shortPlace(moment.place.name) } } : moment, "zh")}</Text>
        {moment.date && moment.precision !== "year" ? <Text className="text-soft tabular-nums">{dateLabel(moment.date, moment.precision, "zh")}{moment.doubt ? `（${DOUBT_WORDS.zh[moment.doubt]}）` : ""}</Text> : null}
        {(index + 1) % between === 0 ? <View className="pt-7">{shown((index + 1) / between - 1)}</View> : null}
      </View>
    );
  });
  return (
    <Band className="pb-4" style={{ backgroundColor: ground }}>
      <Title className="pb-7">它的故事</Title>
      {memories.map((memory) => <Text key={memory.key} variant="headline" className="pb-7">{memory.text}</Text>)}
      {told}
      {photos.slice(Math.floor(moments.length / between)).map((_, index) => shown(Math.floor(moments.length / between) + index))}
    </Band>
  );
}

function Story({ profile }: { profile: Profile }) {
  const correct: Href = { pathname: "/pandas/[slug]/correct", params: { slug: profile.slug } };
  return (
    <>
      <Lately slug={profile.slug} />
      {profile.relatives.length > 0 ? (
        <Band>
          <Title className="pb-6">一家人</Title>
          <Family relatives={profile.relatives} />
        </Band>
      ) : null}
      <Life profile={profile} />
      <Band>
        {profile.sources.length > 0 ? <Sources sources={[...new Map(profile.sources.map((source) => [source.publisher || source.title, source.url]))].map(([name, url]) => ({ name, url }))} /> : null}
        <Text role="link" variant="footnote" className="self-start pt-3 underline" onPress={() => router.push(correct)}>哪里写错了</Text>
      </Band>
    </>
  );
}

/** One panda: how it looks, what can be done with it, and everything known about it. */
export function PandaPage({ slug }: { slug: string }) {
  const now = useNow();
  const { data: profile, isError, refetch } = useQuery(profileQueryOptions(slug));
  const { data: pandas } = useQuery(pandaIndexQueryOptions());
  const { data: roster } = useQuery(rosterQueryOptions());
  const listed = pandas?.find((panda) => panda.slug === slug);
  const living = roster?.find((panda) => panda.slug === slug);
  const name = profile?.name ?? listed?.name;
  const id = profile?.id ?? listed?.id;
  if (pandas && !listed && !profile && isError) {
    return (
      <Page title="没找到这只熊猫">
        <Words main label="看看所有熊猫" onPress={() => router.dismissTo("/pandas")} />
      </Page>
    );
  }
  return (
    <Page
      alone
      bands
      signs={name ? <IconButton icon="send" label={`把${name}发给朋友`} href={{ pathname: "/pandas/[slug]/share", params: { slug } }} /> : null}
      cover={name && id ? (
        <PandaCover panda={{ id, slug, name }}>
          <View className="gap-1.5 pt-1 pb-5">
            {profile ? storyOf(profile).map((paragraph) => <Text key={paragraph} selectable style={{ color: ON_PHOTO.ink }}>{paragraph}</Text>) : null}
          </View>
          {living ? <Facts panda={profile?.birthDoubt ? { ...living, birthDate: null } : living} now={now} /> : null}
          {profile ? <Doing profile={profile} living={living} /> : null}
        </PandaCover>
      ) : undefined}
    >
      {profile ? <Story profile={profile} /> : <Band>{isError ? <LoadFailed message="它的故事暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在想它的故事</Text>}</Band>}
    </Page>
  );
}
