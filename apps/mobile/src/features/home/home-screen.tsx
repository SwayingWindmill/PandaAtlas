import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { localToday } from "@/features/engagement/seen";
import { FacesBand } from "@/features/faces/faces-band";
import { facesOf } from "@/features/faces/round";
import { useMyPanda, useNow } from "@/features/my-panda/store";
import { Choose } from "@/features/my-panda/choose";
import { Actions, type Action } from "@/features/pandas/actions";
import { Family } from "@/features/pandas/family";
import { Figures } from "@/features/pandas/figures";
import { profileQueryOptions } from "@/features/pandas/profile";
import { AfterReveal, Hero } from "@/features/portraits/hero";
import { clockLine } from "@/features/roster/places";
import { type Panda, hasPicture, rosterQueryOptions } from "@/features/roster/roster";

import { Today } from "./today-list";

/** The panda comes out of its drawn face when the app opens and when it is chosen, not each time the page comes back. */
let greeted: string | null = null;

const SIGNS = (
  <>
    <IconButton icon="find" label="找熊猫" href="/search" />
    <IconButton icon="bell" label="通知" href="/notifications" />
  </>
);

function actionsFor({ slug, name, home }: Panda): Action[] {
  const params = { slug };
  return [
    ...(home?.stream ? [{ icon: "live", label: "看直播", url: home.stream } as const] : []),
    { icon: "book", label: "它的故事", href: { pathname: "/pandas/[slug]", params } },
    ...(home?.venue ? [{ icon: "pin", label: "去看它", said: `去${home.name}看它`, href: { pathname: "/institutions/[slug]", params: { slug: home.venue } } } as const] : []),
    { icon: "send", label: "发给朋友", href: { pathname: "/pandas/[slug]/share", params } },
  ];
}

function FamilyOf({ panda }: { panda: Panda }) {
  const { data: profile } = useQuery(profileQueryOptions(panda.slug));
  if (!profile || profile.relatives.length === 0) return null;
  return (
    <View className="pt-9">
      <Text variant="title" className="px-gutter pb-3">{`${panda.name}的家人`}</Text>
      <Family relatives={profile.relatives} />
    </View>
  );
}

function Home({ roster, mine, now }: { roster: readonly Panda[]; mine: Panda | undefined; now: Date }) {
  const [fromFace] = useState(() => mine !== undefined && greeted !== mine.id);
  useEffect(() => {
    if (mine) greeted = mine.id;
  }, [mine]);
  const pictured = roster.filter(hasPicture);
  return (
    <View className="-mx-gutter">
      {mine ? <Hero slug={mine.slug} name={mine.name} fromFace={fromFace} /> : <Choose pandas={pictured} />}
      <AfterReveal plays={fromFace}>
        {mine ? (
          <>
            <Figures panda={mine} now={now} />
            <Actions items={actionsFor(mine)} />
          </>
        ) : null}
        <FacesBand faces={facesOf(localToday(), 0, pictured)} />
        {mine ? <FamilyOf panda={mine} /> : null}
        <Today roster={roster} now={now} />
      </AfterReveal>
    </View>
  );
}

export function HomeScreen() {
  const stored = useMyPanda();
  const now = useNow();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const mine = roster?.find((panda) => panda.id === stored?.panda?.id);
  const home = mine?.home;
  return (
    <Page
      key={mine?.id}
      tab
      line={home ? <Text variant="footnote" numberOfLines={1} className="tabular-nums">{home.timeZone ? `${home.name} ${clockLine(now.getTime(), home.timeZone)}` : home.name}</Text> : null}
      signs={SIGNS}
    >
      {roster && stored ? (
        <Home roster={roster} mine={mine} now={now} />
      ) : isError ? (
        <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} />
      ) : (
        <Text variant="headline" className="pt-6">熊猫正在过来</Text>
      )}
    </Page>
  );
}
