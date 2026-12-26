import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Part, Words } from "@/components/words";
import { useFollowVenue } from "@/features/engagement/followed-venues";
import { shortDay } from "@/features/engagement/seen";
import { useNow } from "@/features/my-panda/store";
import { type Action, Actions } from "@/features/pandas/actions";
import { Shelf } from "@/features/portraits/shelf";
import { clockLine, shortPlace } from "@/features/roster/places";
import { ageOf, hasPicture } from "@/features/roster/roster";
import { venueNewsQueryOptions } from "@/features/venue-news/venue-news";
import { showOnMap } from "@/lib/maps";

import { type Facility, type InstitutionDetail, hostname, institutionQueryOptions } from "./institutions";

const NEWS_SHOWN = 6;

interface Named {
  id: string;
  slug: string;
  name: string;
}

function Names({ pandas }: { pandas: readonly Named[] }) {
  if (pandas.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-x-6">
      {pandas.map((panda) => <Words key={panda.id} label={panda.name} href={{ pathname: "/pandas/[slug]", params: { slug: panda.slug } }} />)}
    </View>
  );
}

/** What a visitor checks before going, as the place itself publishes it. */
function Guide({ facility, named }: { facility: Facility; named: boolean }) {
  const { guide, tips, coordinates, name } = facility;
  return (
    <Part title={named ? `去${shortPlace(name)}` : "怎么去看它们"}>
      <View className="gap-3">
        {guide.map(({ label, value }) => (
          <View key={label}>
            <Text variant="footnote" className="text-soft">{label}</Text>
            <Text selectable>{value}</Text>
          </View>
        ))}
        {tips.map((tip) => <Text key={tip.text} selectable>{tip.text}</Text>)}
        {coordinates ? <Words label="在地图上看" onPress={() => showOnMap(name, { lat: coordinates.latitude, lng: coordinates.longitude })} /> : null}
      </View>
    </Part>
  );
}

function Place({ place }: { place: InstitutionDetail }) {
  const now = useNow();
  const { slug } = place;
  const { data: news } = useQuery(venueNewsQueryOptions(slug));
  const { following, toggle } = useFollowVenue(slug);
  const name = shortPlace(place.name);
  const located = place.facilities.find(({ coordinates }) => coordinates);
  const guides = place.facilities.filter(({ guide, tips, coordinates }) => guide.length > 0 || tips.length > 0 || coordinates);
  const actions: Action[] = [
    ...(place.liveCamUrl ? [{ icon: "live", label: "看直播", url: place.liveCamUrl } as const] : []),
    ...(place.residents.length > 0 ? [{ icon: "ticket", label: "我去了这里", href: { pathname: "/institutions/[slug]/checkin", params: { slug } } } as const] : []),
    { icon: "heart", label: following ? "已关注" : "关注", said: following ? `不再关注${name}` : `关注${name}的消息`, on: following, onPress: toggle },
  ];
  const living = place.residents.filter(({ alive }) => alive);
  const untold = place.residents.filter(({ alive }) => !alive);
  return (
    <>
      {located?.timeZone ? <Text className="-mt-3 tabular-nums">{clockLine(now.getTime(), located.timeZone)}</Text> : null}
      <View className="-mx-gutter pt-2"><Actions items={actions} /></View>
      {place.summary ? <Text variant="readingBody" className="pb-8">{place.summary}</Text> : null}
      {living.length > 0 ? (
        <>
          <Text variant="title" className="pb-3">{`${living.length} 只熊猫住在这里`}</Text>
          <View className="-mx-gutter">
            <Shelf
              pandas={living.filter(hasPicture).map((panda) => ({ ...panda, detail: ageOf({ ...panda, home: null }, now) }))}
              onPress={(panda) => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })}
            />
          </View>
          <Names pandas={living.filter((panda) => !hasPicture(panda))} />
        </>
      ) : null}
      {untold.length > 0 ? <Part title="近况还没有记录的"><Names pandas={untold} /></Part> : null}
      {guides.map((facility) => <Guide key={facility.id} facility={facility} named={guides.length > 1} />)}
      {news && news.length > 0 ? (
        <Part title="最近的事">
          {news.slice(0, NEWS_SHOWN).map((item, index) => <Line key={item.id} first={index === 0} label={item.headline} detail={`${shortDay(item.publishedOn)}，${item.sourcePublisher}`} url={item.sourceUrl} />)}
        </Part>
      ) : null}
      {place.former.length > 0 ? <Part title="以前住在这里"><Names pandas={place.former.map(({ panda }) => panda)} /></Part> : null}
      <View className="pt-8">
        {place.websiteUrl ? <Words label={`${name}的官网`} url={place.websiteUrl} /> : null}
        <Text variant="footnote" className="pt-3 text-soft">资料来自</Text>
        <View className="flex-row flex-wrap gap-x-5">
          {[...new Map([...place.sources, ...place.facilities.flatMap(({ sourceUrls }) => sourceUrls)].map((url) => [hostname(url), url]))].map(([host, url]) => (
            <Text key={host} role="link" variant="footnote" accessibilityLabel={`来源，${host}`} className="py-2 underline" onPress={() => void WebBrowser.openBrowserAsync(url)}>{host}</Text>
          ))}
        </View>
      </View>
    </>
  );
}

/** A home of pandas: the time there, who lives there, and how to go. */
export function PlacePage({ slug }: { slug: string }) {
  const { data: place, isError, refetch } = useQuery(institutionQueryOptions(slug));
  return (
    <Page title={place ? shortPlace(place.name) : undefined}>
      {place ? <Place place={place} /> : isError ? <LoadFailed message="这个地方暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在过去</Text>}
    </Page>
  );
}
