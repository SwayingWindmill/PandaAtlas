import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { IconButton, OnPhoto, Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Band, Note, Words } from "@/components/words";
import { ON_PHOTO, PINK } from "@/design/colors";
import { localToday } from "@/features/engagement/seen";
import { FacesBand } from "@/features/faces/faces-band";
import { facesOf, shuffled } from "@/features/faces/round";
import { Choose } from "@/features/my-panda/choose";
import type { MyPanda } from "@/features/my-panda/my-panda";
import { chooseMyPanda, useMyPanda, useNow } from "@/features/my-panda/store";
import { newsQueryOptions } from "@/features/news/load";
import { dayTold, inTwo, isAbout, isRecent, tallyOf } from "@/features/news/news";
import { Facts } from "@/features/pandas/facts";
import { PandaCover } from "@/features/portraits/cover";
import { HEROES } from "@/features/portraits/heroes";
import { type Panda, hasFace, rosterQueryOptions } from "@/features/roster/roster";
import { successHaptic } from "@/lib/haptics";

import { Birthdays } from "./birthdays";
import { Meet } from "./meet";
import { NewsBand } from "./news-band";
import { RightNow } from "./right-now";
import { Today } from "./today-list";

const SIGNS = (
  <>
    <IconButton icon="find" label="找熊猫" href="/search" />
    <IconButton icon="bell" label="通知" href="/notifications" />
  </>
);

/** The fan's own panda, and what is true of it today. */
function Mine({ mine, now }: { mine: Panda; now: Date }) {
  const { slug, name, home } = mine;
  const stream = home?.stream;
  const today = localToday(now);
  const { data } = useQuery(newsQueryOptions());
  const news = data?.find((one) => isAbout(one, slug) && isRecent(one, today));
  return (
    <PandaCover panda={mine} whole high={news !== undefined}>
      {news ? (
        <View className="pb-4" accessible>
          <Text variant="footnote" className="font-strong tabular-nums" style={{ color: PINK.flat }}>{tallyOf(news, today)?.said ?? dayTold(news.happenedOn, today)}</Text>
          <Text variant="figure" style={{ color: ON_PHOTO.ink }}>{inTwo(news.line, 15)}</Text>
        </View>
      ) : null}
      <Facts panda={mine} now={now} brief={news !== undefined} />
      <View className="-mr-2 flex-row items-center gap-1 pt-5">
        <View className="flex-1 pr-3"><Words main wide label="它的故事" href={{ pathname: "/pandas/[slug]", params: { slug } }} /></View>
        <OnPhoto value>
          {stream ? <IconButton icon="live" label="看直播" onPress={() => void WebBrowser.openBrowserAsync(stream)} /> : null}
          <IconButton icon="send" label={`把${name}发给朋友`} href={{ pathname: "/pandas/[slug]/share", params: { slug } }} />
        </OnPhoto>
      </View>
    </PandaCover>
  );
}

/** Who has no panda yet is met by one, another every day. */
function Stranger({ panda, now }: { panda: Panda; now: Date }) {
  return (
    <PandaCover panda={panda} whole>
      <Text variant="headline" style={{ color: ON_PHOTO.ink }}>今天来见你的，是它。</Text>
      <View className="pt-4"><Facts panda={panda} now={now} /></View>
      <View className="pt-5">
        <Words
          main
          wide
          icon="paw"
          label="做我的熊猫"
          accessibilityLabel={`选${panda.name}做我的熊猫`}
          onPress={() => {
            successHaptic();
            chooseMyPanda(panda);
          }}
        />
      </View>
    </PandaCover>
  );
}

const MET = 6;

function Parts({ roster, mine, chosen, now }: { roster: readonly Panda[]; mine: Panda | undefined; chosen: MyPanda | null; now: Date }) {
  const faces = roster.filter(hasFace);
  const today = localToday(now);
  // Whoever is asked for today is not named next to the question.
  const asked = facesOf(today, 0, faces);
  const others = roster.filter((panda) => panda.id !== mine?.id && !asked.includes(panda));
  // Others every day, of those with a home to tell of and a photo that can be shown large.
  const [beside, ...met] = shuffled(others.filter((panda) => hasFace(panda) && panda.home && panda.hasFullBleedCover), today).slice(0, MET + 1);
  return (
    <>
      {mine ? null : (
        <Band>
          {/* It died, or no more is heard of it. Its page says which. */}
          {chosen ? <View className="pb-10"><Note action="看它的故事" onAction={() => router.push({ pathname: "/pandas/[slug]", params: { slug: chosen.slug } })}>{`${chosen.name}的近况有了变化。`}</Note></View> : null}
          <Choose pandas={faces} />
        </Band>
      )}
      <NewsBand mine={mine?.slug} today={today} />
      {mine ? <RightNow roster={others} now={now} day={today} /> : null}
      <FacesBand key={today} pandas={faces} day={today} />
      <Meet pandas={met} now={now} />
      <Birthdays roster={roster} now={now} />
      <Today roster={roster} beside={beside} now={now} />
    </>
  );
}

export function HomeScreen() {
  const stored = useMyPanda();
  const now = useNow();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const mine = roster?.find((panda) => panda.id === stored?.panda?.id);
  const ready = roster && stored;
  const stranger = ready && !mine && !stored.panda ? shuffled(roster.filter(({ slug, home }) => home && slug in HEROES), localToday(now))[0] : undefined;
  return (
    <Page key={mine?.id} tab bands signs={SIGNS} cover={mine ? <Mine mine={mine} now={now} /> : stranger ? <Stranger panda={stranger} now={now} /> : undefined}>
      {ready ? (
        <Parts roster={roster} mine={mine} chosen={stored.panda} now={now} />
      ) : (
        <Band>{isError ? <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">熊猫正在过来</Text>}</Band>
      )}
    </Page>
  );
}
