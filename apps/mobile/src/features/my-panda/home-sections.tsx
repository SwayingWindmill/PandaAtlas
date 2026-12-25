import { useQuery } from "@tanstack/react-query";
import { visitorDay } from "@zhipanda/my-panda";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ScrollView, View } from "react-native";

import { PandaFace } from "@/components/panda-face";
import { PandaThumb } from "@/components/panda-thumb";
import { PressScale } from "@/components/press-scale";
import { RemoteImage } from "@/components/remote-image";
import { Scrim } from "@/components/scrim";
import { SectionHeader } from "@/components/section-header";
import { Text } from "@/components/ui/text";
import { WEEK_DAYS, whenLabel } from "@/features/birthdays/birthday-week";
import { useFollowed } from "@/features/engagement/favorites";
import { faceQueryOptions, goToUpcomingFace, upcomingFace, useFaceRound } from "@/features/guess/face-round";
import { openPanda } from "@/features/pandas/panda-row";
import type { PandaListItem } from "@/features/pandas/pandas";
import { usePandaCover, usePandaCoverCredit } from "@/lib/covers";
import { cn } from "@/lib/utils";

import { nextBirthdays } from "./my-panda";
import { useNow } from "./store";

const MARK = require("../../../assets/images/splash-icon.png");
const FACE = 72;
const RING = 3;
/** Faces in one row; more than this and the row stops being something to look through. */
const BIRTHDAYS_SHOWN = 12;

/** 认脸 on the home page: the photo the 认脸 tab asks next. Hidden while there is no question. */
export function FaceTeaser() {
  const { data } = useQuery(faceQueryOptions(upcomingFace(useFaceRound())));
  if (!data) return null;
  return (
    <PressScale
      role="link"
      accessibilityLabel="这是谁？去认脸"
      onPress={() => {
        goToUpcomingFace();
        router.push("/guess");
      }}
    >
      <View className="overflow-hidden rounded-card bg-media-placeholder" style={{ aspectRatio: 1, borderCurve: "continuous" }}>
        <RemoteImage source={data.question.photoUrl} contentFit="cover" transition={200} style={{ flex: 1 }} accessible={false} />
        <Scrim id="face-teaser" />
        <View className="absolute inset-x-0 bottom-0 flex-row flex-wrap items-end justify-between gap-row p-inset">
          <Text variant="hero" role="none" className="text-on-media">
            这是谁？
          </Text>
          <View className="min-h-12 justify-center rounded-pill bg-pink px-6" style={{ borderCurve: "continuous" }}>
            <Text variant="headline" role="none" className="text-black">
              认一认
            </Text>
          </View>
        </View>
      </View>
    </PressScale>
  );
}

/** A face the page picked, not the fan: our mark stands in for a photo from Pandapia or of unknown source. */
function PickedFace({ id }: { id: string }) {
  const cover = usePandaCover(id);
  const credit = usePandaCoverCredit(id);
  if (cover && credit && !/pandapia/i.test(credit)) return <PandaFace url={cover} focus={null} size={FACE} />;
  return <Image source={MARK} style={{ width: FACE, height: FACE }} contentFit="contain" accessible={false} />;
}

function Face({ id, slug, name, note, spoken, picked = false, ringed = false }: { id: string; slug: string; name: string; note?: string; spoken: string; picked?: boolean; ringed?: boolean }) {
  return (
    <PressScale
      role="link"
      accessibilityLabel={spoken}
      onPress={() => openPanda(slug)}
      className="items-center gap-hair-gap"
      style={{ width: FACE + RING * 4 }}
    >
      <View className={cn("rounded-full", ringed ? "border-pink" : "border-transparent")} style={{ borderWidth: RING, padding: RING }}>
        {picked ? <PickedFace id={id} /> : <PandaThumb pandaId={id} name={name} size={FACE} />}
      </View>
      <Text variant="subheadline" className="text-center font-semibold" numberOfLines={1}>
        {name}
      </Text>
      {note ? (
        <Text variant="footnote" className="text-center text-muted-foreground tabular-nums" numberOfLines={1}>
          {note}
        </Text>
      ) : null}
    </PressScale>
  );
}

function FaceRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-gutter" contentContainerClassName="gap-stack-tight px-gutter">
      {children}
    </ScrollView>
  );
}

/** Whose birthday comes next; a pink ring says it is today. */
export function BirthdayFaces({ pandas }: { pandas: readonly PandaListItem[] }) {
  const upcoming = nextBirthdays(pandas, visitorDay(useNow()), BIRTHDAYS_SHOWN);
  if (upcoming.length === 0) return null;
  return (
    <View className="gap-row">
      <SectionHeader title="接下来谁过生日" action={upcoming[0]!.inDays < WEEK_DAYS ? { label: "这一周", href: "/birthdays", accessibilityLabel: "这一周的生日" } : undefined} />
      <FaceRow>
        {upcoming.map(({ panda, inDays, age }) => {
          const when = whenLabel(inDays);
          return (
            <Face
              key={panda.id}
              id={panda.id}
              slug={panda.slug}
              name={panda.name}
              note={when}
              spoken={`${panda.name}，${when} ${age} 岁`}
              picked
              ringed={inDays === 0}
            />
          );
        })}
      </FaceRow>
    </View>
  );
}

export function FollowedFaces({ pandas }: { pandas: readonly PandaListItem[] }) {
  const followed = useFollowed();
  const shown = followed ? pandas.filter((panda) => followed.has(panda.id)) : [];
  if (shown.length === 0) return null;
  return (
    <View className="gap-row">
      <SectionHeader title={`你关注的 ${shown.length} 只`} action={{ label: "管理", href: "/following", accessibilityLabel: "管理关注" }} />
      <FaceRow>
        {shown.map((panda) => (
          <Face key={panda.id} id={panda.id} slug={panda.slug} name={panda.name} spoken={panda.name} />
        ))}
      </FaceRow>
    </View>
  );
}
