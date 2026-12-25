import { useQuery } from "@tanstack/react-query";
import { identityLines } from "@zhipanda/my-panda";
import { router } from "expo-router";
import { View, useWindowDimensions } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { StretchyHero } from "@/components/stretchy-hero";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";
import { PandaActions } from "@/features/engagement/panda-actions";
import { pandaNow, pickOf } from "@/features/my-panda/my-panda";
import { PandaFacts, PhotoFade, doubtText } from "@/features/my-panda/portrait";
import { useNow } from "@/features/my-panda/store";
import { placesQueryOptions } from "@/features/pandas/pandas";
import type { Photo, Profile } from "@/features/pandas/profile";
import { PAGE_COLUMN } from "@/lib/surface";

/** How far the name rides up onto the photo's faded foot. */
const OVERLAP = 72;
/** Clears the floating buttons where there is no photo under them. */
const BARE_TOP = 64;

export function stageGround(slug: string): string {
  return pickOf(slug)?.ground ?? semantic.color.light.button;
}

/** The photo shown large: the cover, or the one chosen because the cover hides the face. */
export function stagePhoto(profile: Profile): Photo | null {
  const pick = pickOf(profile.slug);
  return profile.photos.find((photo) => photo.id === pick?.photoId) ?? profile.photos[0] ?? null;
}

export function useStagePhotoHeight(): number {
  const { height, width } = useWindowDimensions();
  return Math.round(Math.min(height * 0.56, width * 1.25));
}

/** The panda over the whole width: its photo, its name, who it is, and how it is right now. */
export function ProfileStage({ profile, scrollY, onHeight }: { profile: Profile; scrollY: SharedValue<number>; onHeight: (height: number) => void }) {
  const insets = useSafeAreaInsets();
  const photoHeight = useStagePhotoHeight();
  const now = useNow();
  const { data: places } = useQuery(placesQueryOptions());
  const { name, slug, home, status, birthDate } = profile;
  const pick = pickOf(slug);
  const ground = stageGround(slug);
  const photo = stagePhoto(profile);
  const place = home?.slug ? [...(places?.values() ?? [])].find((item) => item.slug === home.slug) : undefined;
  const today = pandaNow({ alive: status === "alive", birthDate }, place, now);
  const credit = photo?.creator ?? photo?.source;

  return (
    <View style={{ backgroundColor: ground }} onLayout={(event) => onHeight(event.nativeEvent.layout.height)}>
      {photo ? (
        <StretchyHero
          url={photo.url}
          height={photoHeight}
          scrollY={scrollY}
          ground={ground}
          focus={pick && (!pick.photoId || pick.photoId === photo.id) ? pick.focus : null}
          label={`查看${name}的照片，共 ${profile.photos.length} 张`}
          onPress={() =>
            router.push({ pathname: "/pandas/[slug]/photos", params: { slug, index: String(profile.photos.indexOf(photo)) } })
          }
          overlay={<PhotoFade id={`stage-${profile.id}`} ground={ground} top={false} />}
        />
      ) : (
        <View style={{ height: insets.top + BARE_TOP }} />
      )}
      <View style={photo ? { marginTop: -OVERLAP } : null} pointerEvents="box-none">
        {/* The photo scrolls slower than the page and must not show through under the name. */}
        <View className="absolute inset-x-0 bottom-0" style={{ top: photo ? OVERLAP : 0, backgroundColor: ground }} />
        <View className="gap-stack px-gutter pb-section" style={PAGE_COLUMN} pointerEvents="box-none">
          <View className="gap-stack-tight" pointerEvents="none">
            <Text variant={name.length > 4 ? "display" : "hero"} className="text-on-media">
              {name}
            </Text>
            {profile.alsoWritten.length > 0 ? (
              <Text variant="headline" role="none" className="text-on-media">
                {profile.alsoWritten.join("　")}
              </Text>
            ) : null}
            <Text variant="body" className="text-on-media">
              {identityLines(profile, "zh")
                .map(({ text, doubt }) => `${text}${doubtText(doubt)}。`)
                .join("")}
            </Text>
          </View>
          <PandaFacts
            now={today}
            city={pick && pick.placeSlug === home?.slug ? pick.city.zh : null}
            birthDate={birthDate}
            birthDoubt={profile.birthDoubt}
            deathDate={status === "deceased" ? (profile.deathDate ?? "unknown") : null}
            doubt={profile.statusDoubt}
          />
          <PandaActions pandaId={profile.id} slug={slug} name={name} alive={status === "alive"} />
          {photo && credit ? (
            <Text variant="footnote" className="text-on-media">
              {`照片来自 ${credit}`}
            </Text>
          ) : null}
          {photo ? null : (
            <Text variant="footnote" className="text-on-media">
              还没有它的照片
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}
