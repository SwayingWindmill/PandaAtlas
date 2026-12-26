import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Sources } from "@/components/sources";
import { Text } from "@/components/ui/text";
import { Part, Words } from "@/components/words";
import { useFollowVenue } from "@/features/engagement/followed-venues";
import { shortDay } from "@/features/engagement/seen";
import { useNow } from "@/features/my-panda/store";
import { type Action, Actions } from "@/features/pandas/actions";
import { Names } from "@/features/pandas/names";
import { Shelf } from "@/features/portraits/shelf";
import { clockLine, shortPlace } from "@/features/roster/places";
import { ageOf, hasPicture } from "@/features/roster/roster";
import { venueNewsQueryOptions } from "@/features/venue-news/venue-news";
import { showOnMap } from "@/lib/maps";

import { type Facility, type InstitutionDetail, hostname, institutionQueryOptions } from "./institutions";

const NEWS_SHOWN = 6;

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
  // The place itself first, then the others it runs.
  const guides = place.facilities
    .filter(({ guide, tips, coordinates }) => guide.length > 0 || tips.length > 0 || coordinates)
    .sort((a, b) => Number(shortPlace(b.name) === name) - Number(shortPlace(a.name) === name));
  const actions: Action[] = [
    ...(place.liveCamUrl ? [{ icon: "live", label: "看直播", url: place.liveCamUrl } as const] : []),
    ...(place.residents.length > 0 ? [{ icon: "ticket", label: "我去了这里", href: { pathname: "/institutions/[slug]/checkin", params: { slug } } } as const] : []),
    { icon: "heart", label: following ? "已关注" : "关注", said: following ? `不再关注${name}` : `关注${name}的消息`, on: following, onPress: toggle },
  ];
  const living = place.residents.filter(({ alive }) => alive);
  const elsewhere = [...new Set(living.flatMap((panda) => (panda.place && shortPlace(panda.place) !== name ? shortPlace(panda.place) : [])))];
  const here = living.filter((panda) => !panda.place || !elsewhere.includes(shortPlace(panda.place)));
  const untold = place.residents.filter(({ alive }) => !alive);
  return (
    <>
      {located?.timeZone ? <Text className="-mt-3 tabular-nums">{clockLine(now.getTime(), located.timeZone)}</Text> : null}
      <View className="-mx-gutter pt-2"><Actions items={actions} /></View>
      {place.summary ? <Text variant="readingBody" className="pb-8">{place.summary}</Text> : null}
      {here.length > 0 ? (
        <>
          <Text variant="title" className="pb-3">{`${here.length} 只熊猫住在这里`}</Text>
          <View className="-mx-gutter">
            <Shelf
              pandas={here.filter(hasPicture).map((panda) => ({ ...panda, detail: ageOf({ ...panda, home: null }, now) ?? "生年不详" }))}
              onPress={(panda) => router.push({ pathname: "/pandas/[slug]", params: { slug: panda.slug } })}
            />
          </View>
          <Names pandas={here.filter((panda) => !hasPicture(panda))} />
        </>
      ) : null}
      {elsewhere.map((other) => (
        <Part key={other} title={`还有住在${other}的`}><Names pandas={living.filter(({ place: at }) => at && shortPlace(at) === other)} /></Part>
      ))}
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
        <Sources sources={[...new Map([...place.sources, ...place.facilities.flatMap(({ sourceUrls }) => sourceUrls)].map((url) => [hostname(url), url]))].map(([host, url]) => ({ name: host, url }))} />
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
