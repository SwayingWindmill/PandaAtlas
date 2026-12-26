import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Note, Title } from "@/components/words";
import { ON_PHOTO } from "@/design/colors";
import { localToday } from "@/features/engagement/seen";
import { FacesBand } from "@/features/faces/faces-band";
import { facesOf, shuffled } from "@/features/faces/round";
import type { MyPanda } from "@/features/my-panda/my-panda";
import { useMyPanda, useNow } from "@/features/my-panda/store";
import { Choose } from "@/features/my-panda/choose";
import { Actions, type Action } from "@/features/pandas/actions";
import { Family } from "@/features/pandas/family";
import { Figures } from "@/features/pandas/figures";
import { PhotoGreeting } from "@/features/pandas/photo-greeting";
import { profileQueryOptions } from "@/features/pandas/profile";
import { AfterReveal, HERO_FLOOR, Hero } from "@/features/portraits/hero";
import { PandaPhoto } from "@/features/portraits/panda-photo";
import { clockLine } from "@/features/roster/places";
import { type Panda, hasPicture, rosterQueryOptions } from "@/features/roster/roster";

import { Birthdays } from "./birthdays";
import { Meet } from "./meet";
import { Today } from "./today-list";

/** The panda comes out of its drawn face when the app opens and when it is chosen, not each time the page comes back. */
let greeted: string | null = null;
/** Asked once, as a part of the page appears: the answer changes as soon as the panda has greeted. */
const useGreets = (mine: Panda | undefined) => useState(() => mine !== undefined && hasPicture(mine) && greeted !== mine.id)[0];

const SIGNS = (
  <>
    <IconButton icon="find" label="找熊猫" href="/search" />
    <IconButton icon="bell" label="通知" href="/notifications" />
  </>
);

function actionsFor({ slug, home }: Panda): Action[] {
  const params = { slug };
  return [
    ...(home?.stream ? [{ icon: "live", label: "看直播", url: home.stream } as const] : []),
    { icon: "book", label: "它的故事", href: { pathname: "/pandas/[slug]", params } },
    { icon: "send", label: "发给朋友", href: { pathname: "/pandas/[slug]/share", params } },
  ];
}

function FamilyOf({ panda }: { panda: Panda }) {
  const { data: profile } = useQuery(profileQueryOptions(panda.slug));
  if (!profile || profile.relatives.length === 0) return null;
  return (
    <View className="pt-9">
      <Title icon="twig" className="px-gutter pb-4">{`${panda.name}的家人`}</Title>
      <Family relatives={profile.relatives} />
    </View>
  );
}

const MET = 6;

function Home({ roster, mine, chosen, now }: { roster: readonly Panda[]; mine: Panda | undefined; chosen: MyPanda | null; now: Date }) {
  const fromFace = useGreets(mine);
  const pictured = roster.filter(hasPicture);
  const today = localToday(now);
  // Others every day, of those with a home to tell of and a photo that can be shown large.
  const [beside, ...met] = shuffled(roster.filter((panda) => panda.home && panda.hasFullBleedCover && panda.id !== mine?.id), today).slice(0, MET + 1);
  return (
    <View className="-mx-gutter">
      {/* It died, or no more is heard of it. Its page says which. */}
      {!mine && chosen ? (
        <View className="px-gutter pb-8">
          <Note action="看它的故事" onAction={() => router.push({ pathname: "/pandas/[slug]", params: { slug: chosen.slug } })}>{`${chosen.name}的近况有了变化。`}</Note>
        </View>
      ) : null}
      {mine ? null : <Choose pandas={pictured} />}
      <AfterReveal plays={fromFace}>
        <FacesBand faces={facesOf(today, 0, pictured)} />
        {mine ? <View className="pt-3"><Actions items={actionsFor(mine)} /></View> : null}
        {mine ? <FamilyOf panda={mine} /> : null}
        {/* Who has no panda yet is choosing one, just above. */}
        {mine ? <Meet pandas={met} now={now} /> : null}
        {mine ? <Birthdays roster={roster} now={now} /> : null}
        <Today roster={roster} beside={beside} now={now} />
      </AfterReveal>
    </View>
  );
}

/** The fan's own panda in the light of its hour, and how long it has been here. */
function Greeting({ mine, now }: { mine: Panda; now: Date }) {
  const fromFace = useGreets(mine);
  if (!hasPicture(mine)) return <PhotoGreeting id={mine.id} name={mine.name} panda={mine} now={now} />;
  return (
    <>
      <Hero slug={mine.slug} name={mine.name} fromFace={fromFace} />
      <AfterReveal plays={fromFace}>
        <View className="pt-3.5 pb-4"><Figures panda={mine} now={now} /></View>
      </AfterReveal>
    </>
  );
}
/** From its feet to the sheet. */
const GREETING_FLOOR = HERO_FLOOR + 74;

export function HomeScreen() {
  const stored = useMyPanda();
  const now = useNow();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const mine = roster?.find((panda) => panda.id === stored?.panda?.id);
  useEffect(() => {
    if (mine) greeted = mine.id;
  }, [mine]);
  const home = mine?.home;
  const line = home ? (home.timeZone ? `${home.name} ${clockLine(now.getTime(), home.timeZone)}` : home.name) : null;
  return (
    <Page
      key={mine?.id}
      tab
      line={
        line ? (
          <Pressable role="link" disabled={!home?.venue} accessibilityLabel={line} onPress={() => home?.venue && router.push({ pathname: "/institutions/[slug]", params: { slug: home.venue } })} className="min-h-11 justify-center self-start active:opacity-60">
            <Text variant="footnote" numberOfLines={1} className="tabular-nums" style={mine && !hasPicture(mine) ? { color: ON_PHOTO.ink } : undefined}>{line}</Text>
          </Pressable>
        ) : null
      }
      signs={SIGNS}
      photo={mine && !hasPicture(mine) ? <PandaPhoto id={mine.id} name={mine.name} letter={200} /> : undefined}
      cover={mine ? { floor: GREETING_FLOOR, content: <Greeting key={mine.id} mine={mine} now={now} /> } : undefined}
    >
      {roster && stored ? (
        <Home roster={roster} mine={mine} chosen={stored.panda} now={now} />
      ) : isError ? (
        <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} />
      ) : (
        <Text variant="headline" className="pt-6">熊猫正在过来</Text>
      )}
    </Page>
  );
}
