import { useQuery } from "@tanstack/react-query";
import { HOME_PICKS, dateLabel, localDay, localTime } from "@zhipanda/my-panda";
import { doorAt } from "@zhipanda/my-panda/opening-hours";
import { placeWords } from "@zhipanda/my-panda/places";
import { kilometresBetween } from "@zhipanda/world-map";
import { type ComponentRef, type RefObject, useRef } from "react";
import { type ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Line } from "@/components/line";
import { LoadFailed } from "@/components/load-failed";
import { IconButton, OnPhoto, Page } from "@/components/page";
import { Sources } from "@/components/sources";
import { Text } from "@/components/ui/text";
import { Band, type PartRef, Title, Words } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { useFollowVenue } from "@/features/engagement/followed-venues";
import { localToday, shortDay } from "@/features/engagement/seen";
import { LiveButton } from "@/features/live/live-button";
import { type MapHome, mapHomes } from "@/features/map/homes";
import { useMyPanda, useNow } from "@/features/my-panda/store";
import { aboutOf } from "@/features/pandas/pandas";
import { PandaCover, useHero } from "@/features/portraits/cover";
import { HEROES } from "@/features/portraits/heroes";
import { PhotoWall } from "@/features/portraits/photo-wall";
import { clockLine, shortPlace } from "@/features/roster/places";
import { hasFace, rosterQueryOptions } from "@/features/roster/roster";
import { venueNewsQueryOptions } from "@/features/venue-news/venue-news";
import { useColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { type Facility, type InstitutionDetail, hostname, institutionQueryOptions } from "./institutions";
import { OtherPlaces } from "./other-places";
import { PlaceFaces } from "./place-faces";
import { PlaceQuiz } from "./place-quiz";
import { Ticket } from "./ticket";
import { doorWords, whoLives } from "./visit";
import { VisitDay } from "./visit-day";
import { VisitNotes, hasNotes } from "./visit-notes";
import { VisitWay, hasWay } from "./visit-way";

const NEWS_SHOWN = 6;
const OTHERS_SHOWN = 8;
/** More letters than this do not fit behind a head. */
const LONGEST = 5;

type Resident = InstitutionDetail["residents"][number];

/** One gate a visitor goes through. Who runs several has a page for each of them. */
interface Site {
  name: string;
  /** The big word behind the head of the panda. */
  word: string;
  /** None on the page of somebody with several gates and none under their own name. */
  facility: Facility | null;
  timeZone: string | null;
  here: Resident[];
}

/** Best known first, then those one can see best, the youngest before the others. */
function rank({ slug, hasFullBleedCover }: Resident): number {
  if (HOME_PICKS.some((pick) => pick.slug === slug)) return 0;
  return slug in HEROES ? 1 : hasFace({ slug }) ? 2 : hasFullBleedCover ? 3 : 4;
}

function siteOf(place: InstitutionDetail, asked: string | undefined): Site {
  const { facilities, residents } = place;
  const wordsOf = (facility: Facility) => placeWords(facility.slug, facility.name, "zh");
  const located = facilities.filter(({ coordinates }) => coordinates);
  const facility =
    facilities.find(({ slug }) => slug === asked) ??
    facilities.find((one) => wordsOf(one).name === shortPlace(place.name)) ??
    (located.length === 1 ? located[0]! : null);
  const words = facility ? wordsOf(facility) : { name: shortPlace(place.name), mark: "熊猫中心" };
  return {
    name: words.name,
    word: [...words.name].length <= LONGEST || (!facility && located.length < 2) ? words.name : words.mark,
    facility,
    timeZone: (facility ?? located[0])?.timeZone ?? null,
    here: residents
      // Where in it some of them live was not written down: they are told of on the page of the place itself.
      .filter(({ alive, placeId }) => alive && (!facility || placeId === facility.id || (!asked && !facilities.some(({ id }) => id === placeId))))
      .sort((a, b) => rank(a) - rank(b) || (b.birthDate ?? "").localeCompare(a.birthDate ?? "")),
  };
}

/** The other homes of the same people first, then the nearest. */
function othersOf(homes: readonly MapHome[], place: InstitutionDetail, facility: Facility | null): MapHome[] {
  const own = new Set(place.facilities.map(({ slug }) => slug));
  if (!facility) return homes.filter(({ slug }) => own.has(slug));
  const { coordinates } = facility;
  const far = ({ home }: MapHome) => (coordinates ? kilometresBetween(coordinates, { latitude: home.lat, longitude: home.lng }) : 0);
  return homes
    .filter(({ slug }) => slug !== facility.slug)
    .sort((a, b) => Number(own.has(b.slug)) - Number(own.has(a.slug)) || far(a) - far(b))
    .slice(0, OTHERS_SHOWN);
}

interface CoverProps {
  place: InstitutionDetail;
  site: Site;
  face: Resident;
  now: Date;
  onWay: () => void;
  onTicket: () => void;
}

/** The place behind the head of one who lives there: whether it is open, and what one can do. */
function Cover({ place, site: { name, word, facility, timeZone, here }, face, now, onWay, onTicket }: CoverProps) {
  const { following, toggle } = useFollowVenue(place.slug);
  const hero = useHero(face.slug);
  const door = facility?.hours && timeZone ? doorAt(facility.hours, localDay(now, timeZone), localTime(now, timeZone)) : null;
  const white = { color: ON_PHOTO.ink };
  const way = facility !== null && hasWay(facility);
  return (
    <PandaCover panda={face} place={hero ? word : name}>
      <Text variant="title" role="none" numberOfLines={1} adjustsFontSizeToFit className="tabular-nums" style={white}>{door ? doorWords(door) : timeZone ? clockLine(now.getTime(), timeZone) : name}</Text>
      <Text className="pt-1" style={white}>{whoLives(here.map((panda) => panda.name))}</Text>
      <View className={cn("-mr-2.5 flex-row items-center gap-1 pt-5 pb-3", !way && "-ml-2.5")}>
        {way ? <View className="mr-1.5 flex-1"><Words main wide icon="pin" label="怎么去" accessibilityLabel={`怎么去${name}`} onPress={onWay} /></View> : null}
        <OnPhoto value>
          <IconButton icon="heart" label={following ? `不再关注${name}` : `关注${name}的消息`} on={following} onPress={toggle} />
          <LiveButton venue={place.slug} stream={place.liveCamUrl} />
          {facility ? <IconButton icon="ticket" label="去过了，留张票根" onPress={onTicket} /> : null}
        </OnPhoto>
      </View>
    </PandaCover>
  );
}

function Visit({ facility, now }: { facility: Facility; now: Date }) {
  const { hours, openingHours, timeZone } = facility;
  if (!hours && !openingHours && !hasNotes(facility)) return null;
  return (
    <Band>
      <Title>{hours ? "哪天去" : "什么时候去"}</Title>
      {hours && timeZone ? <VisitDay hours={hours} timeZone={timeZone} now={now} /> : openingHours ? <Text selectable className="pt-3">{openingHours}</Text> : null}
      <VisitNotes facility={facility} />
    </Band>
  );
}

function News({ venue }: { venue: string }) {
  const { data: news } = useQuery(venueNewsQueryOptions(venue));
  if (!news?.length) return null;
  return (
    <Band className="pb-4">
      <Title className="pb-2">最近的事</Title>
      {news.slice(0, NEWS_SHOWN).map((item, index) => <Line key={item.id} first={index === 0} label={item.headline} detail={`${shortDay(item.publishedOn)}，${item.sourcePublisher}`} url={item.sourceUrl} />)}
    </Band>
  );
}

function Parts({ place, site, now, way, ticket }: { place: InstitutionDetail; site: Site; now: Date; way: RefObject<PartRef | null>; ticket: RefObject<PartRef | null> }) {
  const { ground } = useColors();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const mine = useMyPanda()?.panda?.slug;
  const { name, facility, here } = site;
  const faces = roster?.filter(hasFace) ?? [];
  const ids = new Set(here.map(({ id }) => id));
  const untold = place.residents.filter(({ alive, placeId }) => !alive && (!facility || placeId === facility.id));
  const others = othersOf(mapHomes(roster ?? [], mine), place, facility);
  const checkedOn = facility?.verifiedOn ?? place.verifiedOn;
  const sources = [...new Map([...place.sources, ...(facility?.sourceUrls ?? [])].map((url) => [hostname(url), url]))].map(([host, url]) => ({ name: host, url }));
  return (
    <>
      {facility ? <Visit facility={facility} now={now} /> : (
        <Band>
          <Title className="pb-1">选一个地方去看</Title>
          {roster ? <OtherPlaces homes={others} from={null} list /> : isError ? <LoadFailed message="这些地方暂时没读出来。" onRetry={() => void refetch()} /> : <Text className="pt-3">正在过去</Text>}
        </Band>
      )}
      {here.length > 0 ? (
        <Band style={{ backgroundColor: ground }}>
          <Title>{`${here.length} 只住在这里`}</Title>
          <Text className="pt-1.5 text-soft">当天在哪个馆、出不出来，看园区安排。</Text>
          <PlaceFaces pandas={here} now={now} />
        </Band>
      ) : null}
      <PlaceQuiz key={localToday(now)} here={faces.filter(({ id }) => ids.has(id))} others={faces} day={localToday(now)} />
      {facility && hasWay(facility) ? <VisitWay facility={facility} name={name} ref={way} /> : null}
      {facility ? <Ticket venue={place.slug} facility={facility} name={name} now={now} ref={ticket} /> : null}
      <News venue={place.slug} />
      {facility && others.length > 0 ? <Band className="pb-4"><Title>还能去哪里看</Title><OtherPlaces homes={others} from={facility.coordinates} /></Band> : null}
      {untold.length > 0 ? <Band className="pb-4"><Title className="pb-4">近况还没有记录的</Title><PhotoWall across={3} pandas={untold} /></Band> : null}
      {place.former.length > 0 ? <Band className="pb-4"><Title className="pb-4">以前住在这里</Title><PhotoWall across={3} pandas={place.former.map((panda) => ({ ...panda, detail: aboutOf(panda) }))} /></Band> : null}
      <Band className="pt-8 pb-0">
        {place.summary ? <Text variant="footnote" className="pb-4 text-soft">{place.summary}</Text> : null}
        <Text variant="footnote" className="text-soft">{`${checkedOn ? `参观信息 ${dateLabel(checkedOn, "day", "zh")}核对，出发前再看一眼官网。` : ""}住在这里的熊猫是最后一次核实的记录，不是实时位置。`}</Text>
        <View className="pt-3">
          {place.websiteUrl ? <Words label={`${name}的官网`} url={place.websiteUrl} /> : null}
          <Sources sources={sources} />
        </View>
      </Band>
    </>
  );
}

/** A home of pandas: when one gets in, who lives there, and how to go. */
export function PlacePage({ slug, site: asked }: { slug: string; site?: string }) {
  const now = useNow();
  const insets = useSafeAreaInsets();
  const { data: place, isError, refetch } = useQuery(institutionQueryOptions(slug));
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const down = useRef(0);
  const way = useRef<PartRef>(null);
  const ticket = useRef<PartRef>(null);
  const go = (part: RefObject<PartRef | null>) => part.current?.measureInWindow((_x, top) => page.current?.scrollTo({ y: down.current + top - insets.top }));
  const site = place && siteOf(place, asked);
  const face = site && (site.here.find((panda) => panda.slug in HEROES) ?? site.here.find((panda) => panda.hasFullBleedCover) ?? site.here[0]);
  return (
    <Page
      ref={page}
      bands
      onScrolled={(y) => { down.current = y; }}
      cover={place && site && face ? <Cover place={place} site={site} face={face} now={now} onWay={() => go(way)} onTicket={() => go(ticket)} /> : undefined}
    >
      {place && site ? (
        <>
          {face ? null : <Band className="pt-2 pb-0"><Text variant="display" accessibilityRole="header">{site.name}</Text><Text className="pt-2">{whoLives([])}</Text></Band>}
          <Parts place={place} site={site} now={now} way={way} ticket={ticket} />
        </>
      ) : (
        <Band>{isError ? <LoadFailed message="这个地方暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在过去</Text>}</Band>
      )}
    </Page>
  );
}
