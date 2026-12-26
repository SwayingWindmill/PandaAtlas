import { useQuery } from "@tanstack/react-query";
import { View, useWindowDimensions } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Sources } from "@/components/sources";
import { Text } from "@/components/ui/text";
import { Part, Title, Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { useFollowVenue } from "@/features/engagement/followed-venues";
import { shortDay } from "@/features/engagement/seen";
import { useNow } from "@/features/my-panda/store";
import { type Action, Actions } from "@/features/pandas/actions";
import { aboutOf } from "@/features/pandas/pandas";
import { PAGE_WIDTH } from "@/features/portraits/hero";
import { PandaPhoto, PhotoCredit } from "@/features/portraits/panda-photo";
import { PhotoWall } from "@/features/portraits/photo-wall";
import { clockLine, shortPlace } from "@/features/roster/places";
import { ageOf } from "@/features/roster/roster";
import { venueNewsQueryOptions } from "@/features/venue-news/venue-news";
import { showOnMap } from "@/lib/maps";

import { type Facility, type InstitutionDetail, hostname, institutionQueryOptions } from "./institutions";

const NEWS_SHOWN = 6;

/** What a visitor checks before going, as the place itself publishes it. */
function Guide({ facility, named }: { facility: Facility; named: boolean }) {
  const { guide, tips, coordinates, name } = facility;
  return (
    <Part icon="map" title={named ? `去${shortPlace(name)}` : "怎么去看它们"}>
      <View className="gap-3">
        {guide.map(({ label, value }) => (
          <View key={label}>
            <Text variant="footnote" className="text-soft">{label}</Text>
            <Text selectable>{value}</Text>
          </View>
        ))}
        {tips.map((tip) => <Text key={tip.text} selectable>{tip.text}</Text>)}
        {coordinates ? <Words main wide icon="pin" label="在地图上看" onPress={() => showOnMap(name, { lat: coordinates.latitude, lng: coordinates.longitude })} /> : null}
      </View>
    </Part>
  );
}

/** The other site a panda lives at, where the place runs several and one of them goes by its own name. */
function elsewhereOf(place: InstitutionDetail, panda: { place?: string | null }): string | null {
  const [name, home] = [shortPlace(place.name), panda.place ? shortPlace(panda.place) : null];
  const sites = place.facilities.map((facility) => shortPlace(facility.name));
  return home && home !== name && sites.includes(name) && sites.includes(home) ? home : null;
}

const isHere = (place: InstitutionDetail, panda: InstitutionDetail["residents"][number]) => panda.alive && !elsewhereOf(place, panda);

/** The place under its own name, over the photo of one who lives there. */
function Cover({ place, face, now }: { place: InstitutionDetail; face: string; now: Date }) {
  const window = useWindowDimensions();
  const located = place.facilities.find(({ coordinates }) => coordinates);
  const white = { color: ON_PHOTO.ink };
  return (
    <View className="justify-end px-gutter pb-5" style={{ height: Math.min(window.width, PAGE_WIDTH) * 0.78 }}>
      <Text variant="display" accessibilityRole="header" style={white}>{shortPlace(place.name)}</Text>
      {located?.timeZone ? <Text className="tabular-nums" style={white}>{clockLine(now.getTime(), located.timeZone)}</Text> : null}
      <PhotoCredit id={face} />
    </View>
  );
}

function Place({ place }: { place: InstitutionDetail }) {
  const now = useNow();
  const { slug } = place;
  const { data: news } = useQuery(venueNewsQueryOptions(slug));
  const { following, toggle } = useFollowVenue(slug);
  const name = shortPlace(place.name);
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
  const elsewhere = [...new Set(living.flatMap((panda) => elsewhereOf(place, panda) ?? []))];
  const here = living.filter((panda) => !elsewhereOf(place, panda));
  const untold = place.residents.filter(({ alive }) => !alive);
  return (
    <>
      <View className="-mx-gutter pt-2"><Actions items={actions} /></View>
      {place.summary ? <Text variant="readingBody" className="pb-8">{place.summary}</Text> : null}
      {here.length > 0 ? (
        <>
          <Title icon="panda" className="pb-4">{`${here.length} 只熊猫住在这里`}</Title>
          <PhotoWall across={3} pandas={here.map((panda) => ({ ...panda, detail: ageOf({ ...panda, home: null }, now) }))} />
        </>
      ) : null}
      {elsewhere.map((other) => (
        <Part key={other} title={`还有住在${other}的`}><PhotoWall across={3} pandas={living.filter((panda) => elsewhereOf(place, panda) === other)} /></Part>
      ))}
      {untold.length > 0 ? <Part title="近况还没有记录的"><PhotoWall across={3} pandas={untold} /></Part> : null}
      {guides.map((facility) => <Guide key={facility.id} facility={facility} named={guides.length > 1} />)}
      {news && news.length > 0 ? (
        <Part icon="paper" title="最近的事">
          {news.slice(0, NEWS_SHOWN).map((item, index) => <Line key={item.id} first={index === 0} label={item.headline} detail={`${shortDay(item.publishedOn)}，${item.sourcePublisher}`} url={item.sourceUrl} />)}
        </Part>
      ) : null}
      {place.former.length > 0 ? <Part title="以前住在这里"><PhotoWall across={3} pandas={place.former.map(({ panda }) => ({ ...panda, detail: aboutOf(panda) }))} /></Part> : null}
      <View className="pt-8">
        {place.websiteUrl ? <Words label={`${name}的官网`} url={place.websiteUrl} /> : null}
        <Sources sources={[...new Map([...place.sources, ...place.facilities.flatMap(({ sourceUrls }) => sourceUrls)].map((url) => [hostname(url), url]))].map(([host, url]) => ({ name: host, url }))} />
      </View>
    </>
  );
}

/** A home of pandas: the time there, who lives there, and how to go. */
export function PlacePage({ slug }: { slug: string }) {
  const now = useNow();
  const { data: place, isError, refetch } = useQuery(institutionQueryOptions(slug));
  const here = place?.residents.filter((panda) => isHere(place, panda)) ?? [];
  const face = here.find((panda) => panda.hasFullBleedCover) ?? here[0];
  return (
    <Page photo={face ? <PandaPhoto id={face.id} name={face.name} /> : undefined} cover={place && face ? { floor: 0, content: <Cover place={place} face={face.id} now={now} /> } : undefined} title={place && !face ? shortPlace(place.name) : undefined}>
      {place ? <Place place={place} /> : isError ? <LoadFailed message="这个地方暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在过去</Text>}
    </Page>
  );
}
