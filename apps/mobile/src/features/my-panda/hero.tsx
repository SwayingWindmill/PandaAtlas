import { useQuery } from "@tanstack/react-query";
import type { HomePick } from "@zhipanda/my-panda";
import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import { AccessibilityInfo, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { Cake, CalendarDays, Heart, type LucideIcon, MapPin } from "@/components/icons";
import { PandaFace } from "@/components/panda-face";
import { RemoteImage } from "@/components/remote-image";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";
import { useMilestonesOn } from "@/features/milestones/prefs";
import { isCubDay } from "@/features/on-this-day/on-this-day";
import { openPanda } from "@/features/pandas/panda-row";
import { type PandaListItem, placeName, placesQueryOptions } from "@/features/pandas/pandas";
import { longDate, photosQueryOptions, profileQueryOptions } from "@/features/pandas/profile";
import { usePandaCover, usePandaCoverCredit } from "@/lib/covers";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { PAGE_COLUMN } from "@/lib/surface";
import { cn } from "@/lib/utils";

import { type Suggestion, birthdayMates, pandaNow, pickOf, suggestedPandas } from "./my-panda";
import { chooseMyPanda, useNow } from "./store";

const FACE = 60;
const FACE_RING = 3;

/** The photo runs into the ground at its foot, where the name sits, and at its head when something stands over it. */
function PhotoFade({ id, ground, top }: { id: string; ground: string; top: boolean }) {
  return (
    <Svg aria-hidden pointerEvents="none" style={{ position: "absolute", inset: 0 }} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top ? ground : semantic.scrim.color} stopOpacity={top ? 1 : 0.45} />
          <Stop offset="0.18" stopColor={top ? ground : semantic.scrim.color} stopOpacity={0} />
          <Stop offset="0.55" stopColor={ground} stopOpacity={0} />
          <Stop offset="0.99" stopColor={ground} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

function Fact({ icon, label, value, note }: { icon: LucideIcon; label: string; value: string; note?: string }) {
  return (
    <View className="flex-row flex-wrap items-baseline gap-x-row" accessible accessibilityLabel={[label, value, note].filter(Boolean).join("，")}>
      <View className="flex-row items-center gap-1.5" style={{ minWidth: 104 }}>
        <Icon icon={icon} size="footnote" tone="onMedia" strokeWidth={2} />
        <Text variant="subheadline" className="text-on-media">
          {label}
        </Text>
      </View>
      <Text variant="stat" className="text-on-media">
        {value}
      </Text>
      {note ? (
        <Text variant="subheadline" className="text-on-media">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

function HeroButton({ label, icon, primary = false, onPress }: { label: string; icon?: LucideIcon; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      className={cn(
        "min-h-12 flex-row items-center justify-center gap-2 rounded-pill px-6 active:opacity-70",
        primary ? "bg-pink" : "bg-on-media/15",
      )}
      style={{ borderCurve: "continuous" }}
    >
      {icon ? <Icon icon={icon} size="subhead" color={primary ? semantic.color.light.label : undefined} strokeWidth={2.2} /> : null}
      <Text variant="headline" role="none" className={primary ? "text-black" : "text-on-media"}>
        {label}
      </Text>
    </Pressable>
  );
}

/** The photo the panda is shown with: its cover, or the gallery photo chosen because the cover hides the face. */
function useFaceUrl({ panda, pick }: Suggestion): string | null {
  const cover = usePandaCover(pick?.photoId ? undefined : panda.id);
  const { data } = useQuery({ ...photosQueryOptions(panda.slug), enabled: Boolean(pick?.photoId) });
  return pick?.photoId ? (data?.photos.find((photo) => photo.id === pick.photoId)?.url ?? null) : cover;
}

function FaceChoice({ suggestion, selected, onPress }: { suggestion: Suggestion; selected: boolean; onPress: () => void }) {
  const url = useFaceUrl(suggestion);
  return (
    <Pressable
      role="button"
      accessibilityLabel={suggestion.panda.name}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      className={cn("rounded-full active:opacity-70", selected ? "border-pink" : "border-transparent")}
      style={{ borderWidth: FACE_RING, padding: FACE_RING }}
    >
      <PandaFace url={url} focus={suggestion.pick?.focus ?? null} size={FACE} />
    </Pressable>
  );
}

/** One panda over the whole width: its photo, its name, and how it is right now. */
function PandaPortrait({
  panda,
  pick,
  pandas,
  over,
  children,
}: {
  panda: PandaListItem;
  pick: HomePick | null;
  pandas: readonly PandaListItem[];
  /** The question and the faces, when the fan is still choosing. */
  over?: ReactNode;
  children: ReactNode;
}) {
  const { height: windowHeight, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { data: places } = useQuery(placesQueryOptions());
  const { data: profile } = useQuery(profileQueryOptions(panda.slug));
  const cover = usePandaCover(pick?.photoId ? undefined : panda.id);
  const photo = pick?.photoId ? profile?.photos.find((item) => item.id === pick.photoId) : profile?.photos[0];
  const url = photo?.url ?? cover;
  const coverCredit = usePandaCoverCredit(panda.id);
  const credit = photo ? (photo.creator ?? photo.source) : coverCredit;
  const ground = pick?.ground ?? semantic.color.light.button;
  const height = Math.round(Math.min(windowHeight * (over ? 0.42 : 0.56), width * 1.25));

  const place = panda.placeId ? places?.get(panda.placeId) : undefined;
  const lives = place && place.placeType !== "coarse_location" ? placeName(place) : null;
  const { age, clock } = pandaNow(panda, place, now);
  const milestonesOn = useMilestonesOn();
  const mates = panda.alive ? birthdayMates(panda, pandas) : [];
  // Its birthday is told by the count below, so only the other things that happened on this day are said here.
  const memory = panda.alive ? profile?.memories.find((item) => item.kind !== "birthday" && (milestonesOn || !isCubDay(item))) : undefined;
  const line = [
    panda.alive && lives ? `住在${lives}。` : null,
    mates.length > 0 ? `跟${mates.join("、")}同一天生日。` : null,
    memory ? `${memory.text}。` : null,
  ]
    .filter(Boolean)
    .join("");
  const city = pick && pick.placeSlug === place?.slug ? pick.city.zh : null;
  const hasPhoto = url !== null || !profile;

  return (
    <View style={{ backgroundColor: ground }}>
      {over}
      {hasPhoto ? (
        <View style={{ height: over ? height : height + insets.top }}>
          <RemoteImage
            source={url}
            transition={200}
            contentFit="cover"
            contentPosition={pick ? { left: `${pick.focus.x}%`, top: `${pick.focus.y}%` } : "center"}
            style={{ flex: 1 }}
            accessibilityLabel={`${panda.name}的照片`}
          />
          <PhotoFade id={`portrait-${panda.id}`} ground={ground} top={over !== undefined} />
        </View>
      ) : (
        <View style={{ height: over ? 16 : insets.top + 40 }} />
      )}
      <View className="gap-stack px-gutter pb-section" style={[PAGE_COLUMN, hasPhoto ? { marginTop: -72 } : null]}>
        <View className="gap-stack-tight">
          <Text
            variant={panda.name.length > 4 ? "display" : "hero"}
            role={over ? "none" : "heading"}
            className="text-on-media"
          >
            {panda.name}
          </Text>
          {line ? (
            <Text variant="body" className="text-on-media">
              {line}
            </Text>
          ) : null}
        </View>
        {age || clock || panda.deceased ? (
          <View className="gap-1.5">
            {age ? (
              <>
                <Fact icon={CalendarDays} label="来到世上" value={`第 ${age.days.toLocaleString("en-US")} 天`} note={`${age.years} 岁`} />
                <Fact icon={Cake} label="下个生日" value={age.untilBirthday ? `还有 ${age.untilBirthday} 天` : "就是今天"} />
              </>
            ) : null}
            {clock ? (
              <Fact
                icon={MapPin}
                label={city ? `${city}现在` : "当地现在"}
                value={clock.time}
                note={[clock.dark === null ? null : clock.dark ? "天黑了" : "天亮着", clock.doing].filter(Boolean).join("，")}
              />
            ) : null}
            {panda.deceased ? (
              <Text variant="body" className="text-on-media">
                {[panda.birthDate ? `${longDate(panda.birthDate)}出生` : null, profile?.deathDate ? `${longDate(profile.deathDate)}离世` : "已离世"].filter(Boolean).join("，")}
              </Text>
            ) : null}
          </View>
        ) : null}
        <View className="flex-row flex-wrap gap-row">{children}</View>
        {url && credit ? (
          <Text variant="footnote" className="text-on-media">
            {`照片来自 ${credit}`}
          </Text>
        ) : null}
        {!hasPhoto ? (
          <Text variant="footnote" className="text-on-media">
            还没有它的照片
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** The top of the home page: the fan's own panda, or the question which one it is. */
export function MyPandaHero({ mine, pandas, onSwap }: {
  mine: PandaListItem | null;
  pandas: readonly PandaListItem[];
  onSwap: () => void;
}) {
  const insets = useSafeAreaInsets();
  // The panda being swapped, so choosing another one on its own page ends the swap too.
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const suggestions = suggestedPandas(pandas);
  const selected = suggestions.find(({ panda }) => panda.id === selectedId) ?? suggestions[0];

  if (mine && swappingId && swappingId !== mine.id) setSwappingId(null);

  if (mine && swappingId !== mine.id) {
    return (
      <PandaPortrait panda={mine} pick={pickOf(mine.slug)} pandas={pandas}>
        <HeroButton primary label={`看看${/^[A-Za-z0-9]/.test(mine.name) ? " " : ""}${mine.name}`} onPress={() => openPanda(mine.slug)} />
        <HeroButton
          label="换一只"
          onPress={() => {
            setSwappingId(mine.id);
            onSwap();
          }}
        />
      </PandaPortrait>
    );
  }

  const question = (
    <View className="gap-stack pb-stack" style={{ paddingTop: insets.top + (Platform.OS === "ios" ? 12 : 24) }}>
      <View className="px-gutter" style={PAGE_COLUMN}>
        <Text variant="display" className="text-on-media">
          哪只是你的熊猫？
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5 px-gutter" role="group" accessibilityLabel="选一只熊猫">
        {suggestions.map((suggestion) => (
          <FaceChoice
            key={suggestion.panda.id}
            suggestion={suggestion}
            selected={suggestion.panda.id === selected?.panda.id}
            onPress={() => {
              selectionHaptic();
              setSelectedId(suggestion.panda.id);
            }}
          />
        ))}
      </ScrollView>
    </View>
  );
  const others = (
    <>
      <HeroButton label="从全部熊猫里选" onPress={() => router.push("/find")} />
      {mine ? <HeroButton label="不换了" onPress={() => setSwappingId(null)} /> : null}
    </>
  );

  if (!selected) {
    return (
      <View className="bg-black pb-section">
        {question}
        <View className="flex-row flex-wrap gap-row px-gutter" style={PAGE_COLUMN}>
          {others}
        </View>
      </View>
    );
  }

  return (
    <PandaPortrait panda={selected.panda} pick={selected.pick} pandas={pandas} over={question}>
      <HeroButton
        primary
        icon={Heart}
        label="就是它"
        onPress={() => {
          successHaptic();
          chooseMyPanda(selected.panda);
          setSwappingId(null);
          onSwap();
          AccessibilityInfo.announceForAccessibility(`${selected.panda.name}是你的熊猫了`);
        }}
      />
      {others}
    </PandaPortrait>
  );
}
