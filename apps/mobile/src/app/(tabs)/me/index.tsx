import { useQuery } from "@tanstack/react-query";
import { facesDue, visitorDay } from "@zhipanda/my-panda";
import { router } from "expo-router";
import { Pressable, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { Bell, CalendarCheck, Flag, FolderHeart, Heart, History, Pencil, ScanFace, Settings } from "@/components/icons";
import { type LinkItem, LinkList } from "@/components/link-list";
import { LoadFailed } from "@/components/load-failed";
import { SectionHeader } from "@/components/section-header";
import { SideStrip } from "@/components/side-strip";
import { StageButton } from "@/components/stage-button";
import { StagePage } from "@/components/stage-page";
import { Text } from "@/components/ui/text";
import { nearlyKnown, wallNote } from "@/features/book/book";
import { type Book, useBook } from "@/features/book/use-book";
import { checkinsQueryOptions } from "@/features/checkin/checkin";
import { collectionsQueryOptions } from "@/features/collections/collections";
import { contributionsQueryOptions } from "@/features/corrections/submissions";
import { useFollowed } from "@/features/engagement/favorites";
import { useFollowedVenues } from "@/features/engagement/followed-venues";
import { guestCollectionsQueryOptions } from "@/features/engagement/guest-store";
import { localToday } from "@/features/engagement/seen";
import { goToUpcomingFace, useFaceMemory } from "@/features/guess/face-round";
import { guestMilestonesQueryOptions, milestonesQueryOptions } from "@/features/milestones/load";
import { useMilestonesOn } from "@/features/milestones/prefs";
import { useNow } from "@/features/my-panda/store";
import { inboxQueryOptions } from "@/features/notifications/inbox";
import { unreadCount } from "@/features/notifications/notifications";
import { FACE_CELL, Face } from "@/features/pandas/face";
import { longDate } from "@/features/pandas/profile";
import { NameLine } from "@/features/profile/name-line";
import { useSession } from "@/features/session/session";
import { useYearReview } from "@/features/year-review/load";
import { HAIRLINE, PAGE_COLUMN, pageColumn } from "@/lib/surface";
import { useRefetchOnFocus } from "@/lib/use-focus-refetch";

const WALL_ROWS = 2;
const VISITS_SHOWN = 3;

function goGuess() {
  goToUpcomingFace();
  router.push("/guess");
}

/** The pandas the fan knows, the latest first, and what to do to know one more. */
function KnownPandas({ book }: { book: Book }) {
  const { width, fontScale } = useWindowDimensions();
  const now = useNow();
  const memory = useFaceMemory();
  const due = memory ? facesDue(memory, visitorDay(now)).length : 0;
  const { entries, seenCount, recognizedCount } = book.list;
  const columns = Math.max(2, Math.floor(pageColumn(width) / (FACE_CELL * Math.min(fontScale, 1.6))));
  const counts = [seenCount > 0 ? `亲眼见过 ${seenCount} 只` : null, recognizedCount > 0 ? `认出过 ${recognizedCount} 只` : null];

  return (
    <>
      <View className="gap-hair-gap">
        <Text variant="hero" role="heading" aria-level={2} className="text-on-media tabular-nums">
          {entries.length > 0 ? `认识 ${entries.length} 只` : "先认识一只"}
        </Text>
        <Text variant="body" className="text-on-media tabular-nums">
          {entries.length > 0
            ? `${counts.filter(Boolean).join("，")}。`
            : "认对一张脸，那只熊猫就会到这里来。亲眼见过哪只，就在它的页面上记下来。"}
        </Text>
      </View>
      {entries.length > 0 ? (
        <View className="flex-row flex-wrap" style={{ rowGap: 16 }}>
          {entries.slice(0, columns * WALL_ROWS).flatMap((entry) => {
            const panda = book.pandas.get(entry.pandaId);
            return panda ? (
              <Face
                key={panda.id}
                id={panda.id}
                slug={panda.slug}
                name={panda.name}
                note={wallNote(entry, "all", "")}
                width={pageColumn(width) / columns}
                onDark
              />
            ) : [];
          })}
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-row">
        <StageButton primary icon={ScanFace} label={due > 0 ? `再认 ${due} 张认错的` : "去认脸"} onPress={goGuess} />
        {entries.length > 0 ? (
          <StageButton label="全部" accessibilityLabel="认识的熊猫，全部" onPress={() => router.push("/book")} />
        ) : (
          <StageButton label="找熊猫" onPress={() => router.push("/find")} />
        )}
      </View>
    </>
  );
}

/** The place where the fan is closest to knowing everyone. */
function NearlyKnown({ book }: { book: Book }) {
  const base = nearlyKnown(book.bases);
  if (!base) return null;
  const known = new Set(book.list.entries.map((entry) => entry.pandaId));
  const strangers = base.members.flatMap((id) => (known.has(id) ? [] : (book.pandas.get(id) ?? [])));
  return (
    <View className="gap-row">
      <View className="gap-hair-gap">
        <Text variant="title">{`再认识 ${strangers.length} 只，就认全了`}</Text>
        <Text variant="subheadline" className="text-muted-foreground tabular-nums">
          {`资料里有 ${base.members.length} 只住在${base.title}，你认识 ${base.known} 只。`}
        </Text>
      </View>
      <SideStrip label={`${base.title}里你还不认识的熊猫`}>
        {strangers.map((panda) => (
          <Face key={panda.id} id={panda.id} slug={panda.slug} name={panda.name} />
        ))}
      </SideStrip>
    </View>
  );
}

function VisitedPlaces({ book }: { book: Book }) {
  const visits = book.visits.slice(0, VISITS_SHOWN);
  if (visits.length === 0) {
    return (
      <View className="gap-stack-tight">
        <SectionHeader title="去过的地方" action={{ label: "看看有哪些", href: "/institutions", accessibilityLabel: "看看有哪些基地和动物园" }} />
        <Text variant="body" className="text-muted-foreground">
          去看过熊猫，就在那个基地或动物园的页面上记一笔。
        </Text>
      </View>
    );
  }
  return (
    <View className="gap-stack-tight">
      <SectionHeader title="去过的地方" action={{ label: "看猫日记", href: "/visits" }} />
      <View>
        {visits.map(({ checkinId, placeId, visitedOn }, index) => (
          <View key={checkinId} className="gap-hair-gap border-border py-row" style={{ borderTopWidth: index > 0 ? HAIRLINE : 0 }}>
            <Text variant="headline" role="none">{book.placeNames.get(placeId) ?? "已经撤下的地点"}</Text>
            <Text variant="subheadline" className="text-muted-foreground tabular-nums">{longDate(visitedOn)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const count = (value: number | undefined, unit: string) => (value ? `${value.toLocaleString("zh-CN")} ${unit}` : undefined);

function MyLinks() {
  const { state } = useSession();
  const id = state.status === "signedIn" ? state.accountId : "";
  const signedIn = id !== "";
  const signedOut = state.status === "signedOut";
  const today = localToday();
  const year = Number(today.slice(0, 4));
  const milestonesOn = useMilestonesOn();
  const followed = useFollowed()?.size ?? 0;
  const followedVenues = useFollowedVenues()?.size ?? 0;

  const review = useYearReview(year);
  const checkins = useQuery({ ...checkinsQueryOptions(id, today), enabled: signedIn });
  const cloudCollections = useQuery({ ...collectionsQueryOptions(id), enabled: signedIn });
  const guestCollections = useQuery({ ...guestCollectionsQueryOptions(), enabled: signedOut });
  const cloudMilestones = useQuery({ ...milestonesQueryOptions(id), enabled: signedIn && milestonesOn });
  const guestMilestones = useQuery({ ...guestMilestonesQueryOptions(), enabled: signedOut && milestonesOn });
  const inbox = useQuery({ ...inboxQueryOptions(id), enabled: signedIn, select: unreadCount });
  const contributions = useQuery({ ...contributionsQueryOptions(id), enabled: signedIn, select: (items) => items.length });

  useRefetchOnFocus(checkins.refetch, signedIn);
  useRefetchOnFocus(cloudCollections.refetch, signedIn);
  useRefetchOnFocus(cloudMilestones.refetch, signedIn && milestonesOn);
  useRefetchOnFocus(inbox.refetch, signedIn);
  useRefetchOnFocus(contributions.refetch, signedIn);

  const collections = signedIn ? cloudCollections.data : guestCollections.data;
  const milestones = signedIn ? cloudMilestones.data : guestMilestones.data;
  const links: LinkItem[] = [
    { label: "通知与提醒", icon: Bell, note: count(inbox.data, "条未读"), href: "/notifications" },
    ...(review.data && !review.data.review.empty ? [{ label: `${year} 年度回顾`, icon: History, href: "/year-review" } as const] : []),
    { label: "我的关注", icon: Heart, note: [count(followed, "只"), count(followedVenues, "处场馆")].filter(Boolean).join("，") || undefined, href: "/following" },
    { label: "我的合集", icon: FolderHeart, note: count(collections?.length, "个"), href: "/collections" },
    { label: "每日打卡", icon: CalendarCheck, note: count(checkins.data?.totalVisitDays, "天"), href: "/checkin" },
    ...(milestonesOn ? [{ label: "里程碑", icon: Flag, note: count(milestones?.length, "个"), href: "/milestones" } as const] : []),
    { label: "我的纠错", icon: Pencil, note: count(contributions.data, "条"), href: "/contributions" },
  ];
  return <LinkList links={links} />;
}

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const { book, problem, retry } = useBook();
  return (
    <StagePage
      stage={
        <View className="bg-black">
          <View className="gap-stack px-gutter pb-section" style={[PAGE_COLUMN, { paddingTop: insets.top + 24 }]}>
            <View className="gap-hair-gap">
              <View className="flex-row items-center justify-between gap-row">
                <Text variant="display" role="heading" aria-level={1} className="text-on-media">我</Text>
                <Pressable role="button" accessibilityLabel="设置" onPress={() => router.push("/settings")} className="size-11 items-center justify-center active:opacity-60">
                  <Icon icon={Settings} size="title3" tone="onMedia" />
                </Pressable>
              </View>
              <NameLine />
            </View>
            {book ? <KnownPandas book={book} /> : problem ? null : <View style={{ height: 260 }} accessibilityLabel="正在加载" />}
          </View>
        </View>
      }
    >
      {book ? (
        <>
          <NearlyKnown book={book} />
          <VisitedPlaces book={book} />
        </>
      ) : problem && retry ? (
        <LoadFailed message={problem} onRetry={retry} />
      ) : null}
      <MyLinks />
    </StagePage>
  );
}
