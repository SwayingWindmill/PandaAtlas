import { useQuery } from "@tanstack/react-query";
import { DOUBT_WORDS, type LifeMoment, RELATION_WORDS, type Relative, birthLine, dateLabel, momentTitle } from "@zhipanda/my-panda";
import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { type ReactNode, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Chevron } from "@/components/grouped-list";
import { Icon } from "@/components/icon";
import { ChevronDown, ChevronRight, ExternalLink } from "@/components/icons";
import { type LinkItem, LinkList } from "@/components/link-list";
import { PandaFace } from "@/components/panda-face";
import { PandaThumb } from "@/components/panda-thumb";
import { PressScale } from "@/components/press-scale";
import { RemoteImage } from "@/components/remote-image";
import { SectionHeader } from "@/components/section-header";
import { Text } from "@/components/ui/text";
import { institutionListQueryOptions } from "@/features/institutions/institutions";
import { learningText, visibleTips } from "@/features/learning/catalog";
import { useLearningCatalog } from "@/features/learning/use-catalog";
import { useMilestonesOn } from "@/features/milestones/prefs";
import { pickOf } from "@/features/my-panda/my-panda";
import { doubtText } from "@/features/my-panda/portrait";
import { sourceLine } from "@/features/on-this-day/memory-group";
import { DECEASED_POLICY, isCubDay } from "@/features/on-this-day/on-this-day";
import { openPanda } from "@/features/pandas/panda-row";
import type { Photo, Profile } from "@/features/pandas/profile";
import { loadPandaNews, loadVenueNews, mergePandaNewsItems } from "@/features/venue-news/venue-news";
import { resolveVenueLiveCamUrl } from "@/features/viewing/venue-live";
import { HAIRLINE } from "@/lib/surface";

const FACE = 72;
/** Some fathers have more than thirty cubs. */
const RELATIVES_SHOWN = 12;
const PHOTO_HEIGHT = 260;

export function openPandaCorrection(slug: string) {
  router.push({ pathname: "/pandas/[slug]/correct", params: { slug } });
}

function openSource(url: string) {
  void WebBrowser.openBrowserAsync(url);
}

/** What happened on this day in an earlier year. */
export function Memories({ profile }: { profile: Profile }) {
  const sources = new Map(profile.sources.map((source) => [source.id, source]));
  // 满月 and 满百天 are 里程碑, and go with its switch.
  const milestonesOn = useMilestonesOn();
  const memories = profile.memories.filter((memory) => milestonesOn || !isCubDay(memory));
  if (memories.length === 0) return null;
  return (
    <View className="gap-row">
      <SectionHeader title={profile.status === "deceased" ? DECEASED_POLICY.heading : "那年今天"} />
      {memories.map((memory) => {
        const source = sourceLine(memory, memory.sourceIds.map((id) => sources.get(id)).find(Boolean));
        return (
          <View key={memory.key} className="gap-hair-gap">
            <Text variant="body">{memory.text}</Text>
            {source ? (
              <Text variant="footnote" className="text-muted-foreground">
                {source}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function RelativeFace({ relative, width }: { relative: Relative; width: `${number}%` }) {
  const pick = pickOf(relative.slug);
  const relation = RELATION_WORDS.zh[relative.relation];
  return (
    <PressScale
      role="link"
      accessibilityLabel={`${relation}${doubtText(relative.doubt)}，${relative.name}`}
      onPress={() => openPanda(relative.slug)}
      containerStyle={{ width }}
      className="items-center gap-hair-gap px-1"
    >
      {pick && !pick.photoId && relative.photo ? (
        <PandaFace url={relative.photo} focus={pick.focus} size={FACE} />
      ) : (
        <PandaThumb pandaId={relative.id} name={relative.name} size={FACE} />
      )}
      <Text variant="subheadline" className="text-center font-semibold" numberOfLines={2}>
        {relative.name}
      </Text>
      <Text variant="footnote" className="text-center text-muted-foreground">
        {relation}
      </Text>
      {relative.doubt ? (
        <Text variant="footnote" className="text-center text-muted-foreground">
          {DOUBT_WORDS.zh[relative.doubt]}
        </Text>
      ) : null}
    </PressScale>
  );
}

export function FamilySection({ profile }: { profile: Profile }) {
  const { width, fontScale } = useWindowDimensions();
  const [all, setAll] = useState(false);
  if (profile.relatives.length === 0) return null;
  const shown = all || profile.relatives.length <= RELATIVES_SHOWN + 1 ? profile.relatives : profile.relatives.slice(0, RELATIVES_SHOWN);
  const columns = Math.max(2, Math.min(6, Math.floor(width / (92 * Math.min(fontScale, 1.6)))));
  return (
    <View className="gap-row">
      <SectionHeader
        title={`${profile.name}的一家`}
        action={
          profile.inFamilyTree
            ? { label: "看家谱", href: { pathname: "/pandas/[slug]/family", params: { slug: profile.slug } } }
            : undefined
        }
      />
      <View className="flex-row flex-wrap gap-y-stack">
        {shown.map((relative) => (
          <RelativeFace key={relative.id} relative={relative} width={`${100 / columns}%`} />
        ))}
      </View>
      {shown.length < profile.relatives.length ? (
        <QuietAction label={`还有 ${profile.relatives.length - shown.length} 只，都看看`} onPress={() => setAll(true)} />
      ) : null}
    </View>
  );
}

function momentHref(moment: LifeMoment, venues: Profile["venues"]): Href | null {
  const slug = moment.kind === "left" ? null : moment.place?.slug;
  if (!slug) return null;
  const venue = venues[slug];
  return venue
    ? { pathname: "/institutions/[slug]", params: { slug: venue } }
    : { pathname: "/places/[slug]", params: { slug } };
}

function Moment({ moment, year, birth, href }: { moment: LifeMoment; year: string | null; birth: string | null; href: Href | null }) {
  const title = momentTitle(moment, "zh");
  const day = moment.date && moment.precision !== "year" ? dateLabel(moment.date, moment.precision, "zh", false) : null;
  const doubt = doubtText(moment.doubt);
  const stays = moment.current && moment.kind !== "lives";
  const row = (
    <View className="min-w-0 flex-1 flex-row gap-row">
      <Text variant="stat" style={{ width: 68 }}>
        {year}
      </Text>
      <View className="min-w-0 flex-1 gap-hair-gap">
        <Text variant="headline">
          {title}
          {doubt}
        </Text>
        {day || birth ? (
          <Text variant="subheadline" className="text-muted-foreground">
            {[day, birth].filter(Boolean).join("，")}
          </Text>
        ) : null}
        {stays ? (
          <View className="mt-1 self-start rounded-pill bg-pink px-3 py-1">
            <Text variant="footnote" className="font-semibold text-black">
              现在还住在这里
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
  // Several things in one year show the year once; a screen reader hears it each time.
  const spoken = [moment.date ? dateLabel(moment.date, moment.precision, "zh") : "现在", `${title}${doubt}`, birth, stays ? "现在还住在这里" : null]
    .filter(Boolean)
    .join("，");
  if (!href) {
    return (
      <View accessible accessibilityLabel={spoken} className="flex-row py-row">
        {row}
      </View>
    );
  }
  return (
    <Pressable role="link" accessibilityLabel={spoken} onPress={() => router.push(href)} className="flex-row items-center gap-row py-row active:opacity-60">
      {row}
      <Chevron />
    </Pressable>
  );
}

/** Its life by year: born, moved, named, met the public, died. */
export function LifeSection({ profile }: { profile: Profile }) {
  const { life } = profile;
  const birth = profile.birth ? `${birthLine(profile.birth, "zh")}${doubtText(profile.birth.doubt)}` : null;
  if (life.length === 0) return null;
  return (
    <View className="gap-stack-tight">
      <SectionHeader title={`${profile.name}的${profile.status === "deceased" ? "一生" : "经历"}`} />
      <View>
        {life.map((moment, index) => {
          const year = moment.date?.slice(0, 4) ?? "现在";
          return (
            <Moment
              key={moment.id}
              moment={moment}
              year={life[index - 1]?.date?.slice(0, 4) === year ? null : year}
              birth={moment.kind === "birth" ? birth : null}
              href={momentHref(moment, profile.venues)}
            />
          );
        })}
      </View>
    </View>
  );
}

function openPhoto(slug: string, index: number) {
  router.push({ pathname: "/pandas/[slug]/photos", params: { slug, index: String(index) } });
}

export function PhotosSection({ profile, shown }: { profile: Profile; shown: Photo | null }) {
  const rest = profile.photos.flatMap((photo, index) => (photo === shown ? [] : [{ photo, index }]));
  if (rest.length === 0) return null;
  return (
    <View className="gap-row">
      <SectionHeader
        title="更多照片"
        action={{
          label: `全部 ${profile.photos.length} 张`,
          href: { pathname: "/pandas/[slug]/photos", params: { slug: profile.slug } },
        }}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-gutter" contentContainerClassName="gap-stack-tight px-gutter">
        {rest.map(({ photo, index }) => (
          <PressScale
            key={photo.id}
            role="link"
            accessibilityLabel={`照片 ${index + 1}`}
            onPress={() => openPhoto(profile.slug, index)}
            className="gap-hair-gap"
            style={{ width: PHOTO_HEIGHT * 0.8 }}
          >
            <View className="overflow-hidden rounded-card bg-media-placeholder" style={{ height: PHOTO_HEIGHT, borderCurve: "continuous" }}>
              <RemoteImage source={photo.url} contentFit="cover" transition={200} style={{ flex: 1 }} accessible={false} />
            </View>
            {photo.creator ?? photo.source ? (
              <Text variant="footnote" className="text-muted-foreground" numberOfLines={1}>
                {`照片来自 ${photo.creator ?? photo.source}`}
              </Text>
            ) : null}
          </PressScale>
        ))}
      </ScrollView>
    </View>
  );
}

/** How to tell this panda from the others, when somebody has written it down. */
export function FaceGuideSection({ profile }: { profile: Profile }) {
  const { state } = useLearningCatalog();
  const guide = state.status === "ready" ? state.catalog.faceGuides.find((item) => item.pandaSlug === profile.slug) : undefined;
  const tips = guide ? visibleTips(guide.tips).slice(0, 3) : [];
  if (!guide || tips.length === 0) return null;
  return (
    <View className="gap-row">
      <SectionHeader
        title={`怎么认出${profile.name}`}
        action={{ label: "看全部", href: { pathname: "/learn/faces/[slug]", params: { slug: guide.slug } }, accessibilityLabel: `${profile.name}的认脸指南` }}
      />
      {tips.map((tip) => (
        <View key={tip.key} className="gap-hair-gap">
          <Text variant="headline">{learningText(tip.label)}</Text>
          <Text variant="body">{learningText(tip.body)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Announcements and reports that name this panda, newest first. */
export function NewsSection({ profile }: { profile: Profile }) {
  const { data: venueItems } = useQuery({
    queryKey: ["public", "venue-news", "all"],
    queryFn: () => loadVenueNews(),
    staleTime: 300_000,
  });
  const { data: pandaItems } = useQuery({
    queryKey: ["public", "panda-news", profile.slug],
    queryFn: () => loadPandaNews(profile.slug),
    staleTime: 300_000,
  });
  const items = mergePandaNewsItems(venueItems ?? [], pandaItems ?? [], profile.slug, 3);
  if (items.length === 0) return null;
  return (
    <View className="gap-stack-tight">
      <SectionHeader title={`${profile.name}的消息`} />
      <View>
        {items.map((item, index) => (
          <Pressable
            key={item.id}
            role="link"
            accessibilityLabel={`${item.headline}，${item.sourcePublisher}，${item.publishedOn}`}
            accessibilityHint="在浏览器中打开"
            onPress={() => openSource(item.sourceUrl)}
            className="flex-row items-center gap-row border-border py-row active:opacity-60"
            style={{ borderTopWidth: index > 0 ? HAIRLINE : 0 }}
          >
            <View className="min-w-0 flex-1 gap-hair-gap">
              <Text variant="headline">{item.headline}</Text>
              <Text variant="footnote" className="text-muted-foreground">
                {`${item.sourcePublisher}　${item.publishedOn}`}
              </Text>
            </View>
            <Icon icon={ExternalLink} size="footnote" tone="tertiary" strokeWidth={2} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Going to see it, then what else there is to do with it. */
export function ProfileLinks({ profile }: { profile: Profile }) {
  const { slug, home } = profile;
  const venue = profile.status === "alive" && home?.slug ? profile.venues[home.slug] : undefined;
  const { data: institutions } = useQuery({ ...institutionListQueryOptions(), enabled: venue !== undefined });
  const live = venue
    ? resolveVenueLiveCamUrl(venue, institutions?.find((item) => item.slug === venue)?.profile?.liveCamUrl)
    : null;
  const links: LinkItem[] = [
    ...(venue ? [{ label: `去${home!.name}看它`, href: { pathname: "/institutions/[slug]", params: { slug: venue } } } as const] : []),
    ...(live ? [{ label: "看那里的直播", url: live }] : []),
    { label: "它和别的熊猫是什么关系", href: { pathname: "/relationship", params: { from: slug } } },
    { label: "和别的熊猫比一比", href: { pathname: "/compare", params: { a: slug } } },
  ];
  return <LinkList links={links} />;
}

function QuietAction({ label, spoken, expanded, onPress, children }: { label: string; spoken?: string; expanded?: boolean; onPress: () => void; children?: ReactNode }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={spoken}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      className="min-h-11 flex-row items-center gap-1 self-start active:opacity-60"
    >
      <Text variant="subheadline" className="font-semibold">
        {label}
      </Text>
      {children}
    </Pressable>
  );
}

/** Where all of this is written down, and how to say that it is wrong. */
export function SourcesSection({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const { sources, checkedOn } = profile;
  return (
    <View>
      {sources.length > 0 ? (
        <QuietAction label={`资料来自 ${sources.length} 处`} expanded={open} onPress={() => setOpen(!open)}>
          <Icon icon={open ? ChevronDown : ChevronRight} size="footnote" strokeWidth={2.2} />
        </QuietAction>
      ) : null}
      {open ? (
        <View className="pb-row">
          {sources.map((source) => (
            <Pressable
              key={source.id}
              role="link"
              accessibilityLabel={`${source.publisher}，${source.title}`}
              accessibilityHint="在浏览器中打开"
              onPress={() => openSource(source.url)}
              className="min-h-11 justify-center border-border py-stack-tight active:opacity-60"
              style={{ borderTopWidth: HAIRLINE }}
            >
              <Text variant="subheadline">{source.title}</Text>
              <Text variant="footnote" className="text-muted-foreground">
                {source.publisher}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <QuietAction label="资料有误？告诉我们" onPress={() => openPandaCorrection(profile.slug)} />
      {checkedOn ? (
        <Text variant="footnote" className="pt-hair-gap text-muted-foreground">
          {`最近一次核对：${dateLabel(checkedOn, "day", "zh")}`}
        </Text>
      ) : null}
    </View>
  );
}
