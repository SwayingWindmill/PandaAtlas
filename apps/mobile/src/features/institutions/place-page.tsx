import { useQuery } from "@tanstack/react-query";
import { placeWords } from "@zhipanda/my-panda/places";
import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Sources } from "@/components/sources";
import { Text } from "@/components/ui/text";
import { Part, Title, Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { useFollowVenue } from "@/features/engagement/followed-venues";
import { shortDay } from "@/features/engagement/seen";
import { useNow } from "@/features/my-panda/store";
import { aboutOf } from "@/features/pandas/pandas";
import { PhotoCover } from "@/features/portraits/cover";
import { PhotoWall } from "@/features/portraits/photo-wall";
import type { Shown } from "@/features/portraits/shot";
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
        {coordinates && named ? <Words icon="pin" label="在地图上看" onPress={() => showOnMap(name, { lat: coordinates.latitude, lng: coordinates.longitude })} /> : null}
      </View>
    </Part>
  );
}

/** One gate a visitor goes through. Who runs several has a page for each of them. */
interface Site {
  name: string;
  /** None on the page of somebody with several gates and none under their own name. */
  facility: Facility | null;
  timeZone: string | null;
  /** Where some of its pandas live, if that is another site with a name of its own. */
  elsewhereOf: (panda: { placeId: string | null }) => Facility | null;
}

function siteOf(place: InstitutionDetail, asked: string | undefined): Site {
  const nameOf = (facility: Facility) => placeWords(facility.slug, facility.name, "zh").name;
  const chosen = place.facilities.find(({ slug }) => slug === asked);
  const own = place.facilities.find((facility) => nameOf(facility) === shortPlace(place.name));
  const located = place.facilities.filter(({ coordinates }) => coordinates);
  const facility = chosen ?? own ?? (located.length === 1 ? located[0]! : null);
  return {
    name: chosen ? nameOf(chosen) : shortPlace(place.name),
    facility,
    timeZone: (facility ?? located[0])?.timeZone ?? null,
    elsewhereOf: ({ placeId }) => (facility && place.facilities.find(({ id }) => id === placeId && id !== facility.id)) || null,
  };
}

/** The place under its own name, on the photo of one who lives there. */
function Cover({ site: { name, timeZone }, face, now }: { site: Site; face: Shown; now: Date }) {
  const white = { color: ON_PHOTO.ink };
  return (
    <PhotoCover panda={face}>
      <Text variant="display" accessibilityRole="header" style={white}>{name}</Text>
      {timeZone ? <Text className="tabular-nums" style={white}>{clockLine(now.getTime(), timeZone)}</Text> : null}
    </PhotoCover>
  );
}

function Place({ place, site, alone }: { place: InstitutionDetail; site: Site; alone: boolean }) {
  const now = useNow();
  const { slug } = place;
  const { data: news } = useQuery(venueNewsQueryOptions(slug));
  const { following, toggle } = useFollowVenue(slug);
  const { name, facility, elsewhereOf } = site;
  // The place itself first, then the others it runs.
  const guides = place.facilities
    .filter((one) => (one.guide.length > 0 || one.tips.length > 0 || (one.coordinates && one !== facility)) && (!alone || one === facility))
    .sort((a, b) => Number(b === facility) - Number(a === facility));
  const gate = facility?.coordinates;
  const living = place.residents.filter(({ alive }) => alive);
  const elsewhere = alone ? [] : [...new Set(living.flatMap((panda) => elsewhereOf(panda) ?? []))];
  const here = living.filter((panda) => !elsewhereOf(panda));
  const untold = place.residents.filter((panda) => !panda.alive && !(alone && elsewhereOf(panda)));
  return (
    <>
      <View className="-mr-2.5 flex-row items-center gap-1 pt-6 pb-8">
        {gate ? <View className="mr-1.5 flex-1"><Words main wide icon="pin" label="怎么去" accessibilityLabel={`怎么去${name}`} onPress={() => showOnMap(name, { lat: gate.latitude, lng: gate.longitude })} /></View> : null}
        <IconButton icon="heart" label={following ? `不再关注${name}` : `关注${name}的消息`} on={following} onPress={toggle} />
        {place.liveCamUrl ? <IconButton icon="live" label="看直播" onPress={() => void WebBrowser.openBrowserAsync(place.liveCamUrl!)} /> : null}
        {place.residents.length > 0 ? <IconButton icon="ticket" label="我去了这里" href={{ pathname: "/institutions/[slug]/checkin", params: { slug } }} /> : null}
      </View>
      {place.summary ? <Text variant="readingBody" className="pb-8">{place.summary}</Text> : null}
      {here.length > 0 ? (
        <>
          <Title icon="panda" className="pb-4">{`${here.length} 只熊猫住在这里`}</Title>
          <PhotoWall across={3} pandas={here.map((panda) => ({ ...panda, detail: ageOf({ ...panda, home: null }, now) }))} />
        </>
      ) : null}
      {elsewhere.map((other) => (
        <Part key={other.id} title={`还有住在${shortPlace(other.name)}的`}><PhotoWall across={3} pandas={living.filter((panda) => elsewhereOf(panda) === other)} /></Part>
      ))}
      {untold.length > 0 ? <Part title="近况还没有记录的"><PhotoWall across={3} pandas={untold} /></Part> : null}
      {guides.map((one) => <Guide key={one.id} facility={one} named={guides.length > 1} />)}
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
export function PlacePage({ slug, site: asked }: { slug: string; site?: string }) {
  const now = useNow();
  const { data: place, isError, refetch } = useQuery(institutionQueryOptions(slug));
  const site = place && siteOf(place, asked);
  const here = place?.residents.filter((panda) => panda.alive && !site?.elsewhereOf(panda)) ?? [];
  const face = here.find((panda) => panda.hasFullBleedCover) ?? here[0];
  return (
    <Page cover={site && face ? <Cover site={site} face={face} now={now} /> : undefined} title={site && !face ? site.name : undefined}>
      {place && site ? <Place place={place} site={site} alone={asked !== undefined && site.facility?.slug === asked} /> : isError ? <LoadFailed message="这个地方暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在过去</Text>}
    </Page>
  );
}
