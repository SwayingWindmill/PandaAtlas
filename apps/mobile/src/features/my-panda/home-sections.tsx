import { useQuery } from "@tanstack/react-query";
import { visitorDay } from "@zhipanda/my-panda";
import { Image } from "expo-image";
import { router } from "expo-router";
import { View } from "react-native";

import { PandaFace } from "@/components/panda-face";
import { PressScale } from "@/components/press-scale";
import { RemoteImage } from "@/components/remote-image";
import { Scrim } from "@/components/scrim";
import { SectionHeader } from "@/components/section-header";
import { SideStrip } from "@/components/side-strip";
import { Text } from "@/components/ui/text";
import { WEEK_DAYS, whenLabel } from "@/features/birthdays/birthday-week";
import { useFollowed } from "@/features/engagement/favorites";
import { faceQueryOptions, goToUpcomingFace, upcomingFace, useFaceRound } from "@/features/guess/face-round";
import { FACE, Face } from "@/features/pandas/face";
import type { PandaListItem } from "@/features/pandas/pandas";
import { usePandaCover, usePandaCoverCredit } from "@/lib/covers";

import { nextBirthdays } from "./my-panda";
import { useNow } from "./store";

const MARK = require("../../../assets/images/splash-icon.png");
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

/** Whose birthday comes next; a pink ring says it is today. */
export function BirthdayFaces({ pandas }: { pandas: readonly PandaListItem[] }) {
  const upcoming = nextBirthdays(pandas, visitorDay(useNow()), BIRTHDAYS_SHOWN);
  if (upcoming.length === 0) return null;
  return (
    <View className="gap-row">
      <SectionHeader title="接下来谁过生日" action={upcoming[0]!.inDays < WEEK_DAYS ? { label: "这一周", href: "/birthdays", accessibilityLabel: "这一周的生日" } : undefined} />
      <SideStrip>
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
              photo={<PickedFace id={panda.id} />}
              ringed={inDays === 0}
            />
          );
        })}
      </SideStrip>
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
      <SideStrip>
        {shown.map((panda) => (
          <Face key={panda.id} id={panda.id} slug={panda.slug} name={panda.name} />
        ))}
      </SideStrip>
    </View>
  );
}
