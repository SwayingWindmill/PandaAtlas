import { useQuery } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable } from "uniwind";

import { Chevron, ListCell, ListSection, useStacked } from "@/components/grouped-list";
import { Icon } from "@/components/icon";
import { Bell, BookOpen, CalendarHeart, FilePen, Flag, FolderHeart, Pencil, Settings } from "@/components/icons";
import { LoadFailed } from "@/components/load-failed";
import { BARLESS_TOP, NO_WEB_BAR_TITLE, ROOT_TITLE_IN_COLUMN } from "@/components/page";
import { PandaThumb } from "@/components/panda-thumb";
import { PressScale } from "@/components/press-scale";
import { StatusBarCover } from "@/components/status-bar-cover";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { PAGE_ENTER } from "@/design/motion";
import { type SeenEntry, buildLifeList } from "@/features/book/book";
import { LitCard } from "@/features/book/lit-card";
import { checkinsQueryOptions, dayMark, weekOf } from "@/features/checkin/checkin";
import { DayCircle, useDayCircle } from "@/features/checkin/day-mark";
import { collectionsQueryOptions } from "@/features/collections/collections";
import { contributionsQueryOptions } from "@/features/corrections/submissions";
import { useFollowed } from "@/features/engagement/favorites";
import { useFollowedVenues } from "@/features/engagement/followed-venues";
import {
  guestCollectionsQueryOptions,
  guestGamesQueryOptions,
  guestSeenQueryOptions,
  guestVisitsQueryOptions,
} from "@/features/engagement/guest-store";
import { localToday } from "@/features/engagement/seen";
import { guestMilestonesQueryOptions, milestonesQueryOptions } from "@/features/milestones/load";
import { useMilestonesOn } from "@/features/milestones/prefs";
import { inboxQueryOptions } from "@/features/notifications/inbox";
import { unreadCount } from "@/features/notifications/notifications";
import { openPanda } from "@/features/pandas/panda-row";
import { type PandaListItem, pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { ProfileAvatar } from "@/features/profile/avatar";
import { NICKNAME_MAX, displayName, useProfile } from "@/features/profile/profile";
import { useAccount } from "@/features/session/account";
import { useSession } from "@/features/session/session";
import { useStoryPhotos } from "@/features/today/story-photos";
import { mergeVisitsWithQueue, useQueuedCheckins } from "@/features/visits/offline-checkin-queue";
import { photoScopeFor, useAllVisitPhotos } from "@/features/visits/visit-photos";
import { getVisitPhotos } from "@/features/visits/visit-photos-model";
import { visitsQueryOptions } from "@/features/visits/visits";
import { YearReviewBanner } from "@/features/year-review/banner";
import { authedApi } from "@/lib/api";
import { useBottomClearance } from "@/lib/bottom-clearance";
import { successHaptic } from "@/lib/haptics";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { failedWithoutData } from "@/lib/query-failed";
import { PAGE_COLUMN } from "@/lib/surface";
import { useRefetchOnFocus } from "@/lib/use-focus-refetch";

const HEADER_AVATAR = 44;
const FOLLOW_THUMB = 60;
const MILESTONE_THUMB = 40;
const WEEK_DOT_MAX = 16;

async function loadCloudLifeCounts() {
  const [games, seen] = await Promise.all([
    authedApi.GET("/api/v2/me/panda-book"),
    authedApi.GET("/api/v2/me/seen-pandas"),
  ]);
  if (!games.data || !seen.data) throw new Error("Book summary unavailable");
  return buildLifeList(games.data.items, seen.data.items);
}

function yearMonthLabel(date: string): string {
  const [year, month] = date.split("-");
  return year && month ? `${year} 年 ${Number(month)} 月` : date;
}

function formatCount(value: number | undefined): string | undefined {
  return value === undefined || value === 0 ? undefined : value.toLocaleString("zh-CN");
}

function SettingsAction() {
  return (
    <Pressable
      role="button"
      accessibilityLabel="设置"
      onPress={() => router.push("/settings")}
      className="size-11 items-center justify-center active:opacity-70"
    >
      <Icon icon={Settings} size="body" tone="label" />
    </Pressable>
  );
}

function PassportHeader({
  signedIn,
  email,
  leadPanda,
}: {
  signedIn: boolean;
  email: string | null;
  leadPanda: PandaListItem | undefined;
}) {
  const muted = String(useCSSVariable("--color-muted-foreground"));
  const story = useStoryPhotos(localToday(), 1);
  const { profile, rename } = useProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");

  async function save() {
    setStatus("saving");
    if (!(await rename(draft))) {
      setStatus("failed");
      return;
    }
    successHaptic();
    setEditing(false);
    setStatus("idle");
  }

  if (signedIn && !profile) {
    return <Skeleton className="h-12 w-full rounded-control" accessibilityLabel="正在加载" />;
  }

  const title = signedIn && profile ? displayName(profile, email) : "熊猫护照";
  const subtitle = signedIn ? "已云端同步" : "本机记录";
  const guestPhoto = !leadPanda ? story[0] : undefined;

  return (
    <View className="gap-row">
      <View className="flex-row items-center gap-row">
        {leadPanda ? (
          <PandaThumb pandaId={leadPanda.id} name={leadPanda.name} size={HEADER_AVATAR} />
        ) : guestPhoto ? (
          <PandaThumb pandaId={guestPhoto.pandaId} name={guestPhoto.name} photoUrl={guestPhoto.url} size={HEADER_AVATAR} />
        ) : (
          <ProfileAvatar name={signedIn ? title : null} size={HEADER_AVATAR} quiet />
        )}
        <View className="min-w-0 flex-1 gap-hair-gap">
          <Text variant="headline" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="footnote" className="text-muted-foreground" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        {signedIn ? (
          editing ? null : (
            <Pressable
              onPress={() => {
                setDraft(profile?.nickname ?? "");
                setEditing(true);
              }}
              role="button"
              accessibilityLabel="改名字"
              className="size-11 items-center justify-center active:opacity-70"
            >
              <Icon icon={Pencil} tone="tint" />
            </Pressable>
          )
        ) : (
          <Button variant="tinted" size="sm" onPress={() => router.push("/sign-in")}>
            <Text>绑定同步</Text>
          </Button>
        )}
      </View>

      {signedIn && editing ? (
        <View className="gap-stack-tight">
          <TextInput
            value={draft}
            onChangeText={(value) => setDraft(value.slice(0, NICKNAME_MAX))}
            placeholder="名字"
            placeholderTextColor={muted}
            accessibilityLabel="名字"
            autoFocus
            maxFontSizeMultiplier={2}
            className="h-11 rounded-control bg-secondary px-row text-body text-foreground"
            style={{ borderCurve: "continuous" }}
          />
          <View className="flex-row gap-stack-tight">
            <Button size="sm" onPress={() => void save()} disabled={status === "saving" || draft.trim().length === 0}>
              <Text>保存</Text>
            </Button>
            <Button size="sm" variant="plain" onPress={() => setEditing(false)}>
              <Text>取消</Text>
            </Button>
          </View>
          {status === "failed" ? (
            <Text variant="footnote" className="text-destructive">
              没能保存，请再试一次。
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function BentoDashboard({ signedIn, email }: { signedIn: boolean; email: string | null }) {
  const stacked = useStacked();
  const weekCircle = useDayCircle(WEEK_DOT_MAX, 10);
  const { accountId } = useAccount();
  const id = accountId ?? "";
  const signedOut = !signedIn;
  const today = localToday();
  const week = useMemo(() => weekOf(today), [today]);

  const followed = useFollowed();
  const followedVenues = useFollowedVenues();
  const milestonesOn = useMilestonesOn();

  const indexQuery = useQuery(pandaIndexQueryOptions());

  const cloudBook = useQuery({
    queryKey: ["private", id, "me-book"],
    queryFn: loadCloudLifeCounts,
    enabled: signedIn && id.length > 0,
  });
  const guestSeen = useQuery({ ...guestSeenQueryOptions(), enabled: signedOut });
  const guestGames = useQuery({ ...guestGamesQueryOptions(), enabled: signedOut });

  const cloudVisits = useQuery({ ...visitsQueryOptions(id), enabled: signedIn && id.length > 0 });
  const guestVisits = useQuery({ ...guestVisitsQueryOptions(), enabled: signedOut });
  const queuedCheckins = useQueuedCheckins(signedIn ? id : null);

  const dailyCheckins = useQuery({ ...checkinsQueryOptions(id, today), enabled: signedIn && id.length > 0 });

  const cloudCollections = useQuery({ ...collectionsQueryOptions(id), enabled: signedIn && id.length > 0 });
  const guestCollections = useQuery({ ...guestCollectionsQueryOptions(), enabled: signedOut });

  const cloudMilestones = useQuery({ ...milestonesQueryOptions(id), enabled: signedIn && id.length > 0 && milestonesOn });
  const guestMilestones = useQuery({ ...guestMilestonesQueryOptions(), enabled: signedOut && milestonesOn });

  const inbox = useQuery({ ...inboxQueryOptions(id), enabled: signedIn && id.length > 0, select: unreadCount });
  const contributions = useQuery({
    ...contributionsQueryOptions(id),
    enabled: signedIn && id.length > 0,
    select: (items) => items.length,
  });

  useRefetchOnFocus(cloudBook.refetch, signedIn && id.length > 0);
  useRefetchOnFocus(cloudVisits.refetch, signedIn && id.length > 0);
  useRefetchOnFocus(dailyCheckins.refetch, signedIn && id.length > 0);
  useRefetchOnFocus(cloudCollections.refetch, signedIn && id.length > 0);
  useRefetchOnFocus(cloudMilestones.refetch, signedIn && id.length > 0 && milestonesOn);
  useRefetchOnFocus(inbox.refetch, signedIn && id.length > 0);
  useRefetchOnFocus(contributions.refetch, signedIn && id.length > 0);

  const guestLifeList = useMemo(() => {
    if (!signedOut || !guestSeen.data || !guestGames.data) return undefined;
    const seenEntries: SeenEntry[] = Object.entries(guestSeen.data).map(([pandaId, entry]) => ({
      pandaId,
      seenOn: entry.seenOn,
      placeId: entry.placeId ?? null,
      firstSeenAt: entry.firstSeenAt,
    }));
    return buildLifeList(guestGames.data, seenEntries);
  }, [guestGames.data, guestSeen.data, signedOut]);

  const lifeList = signedIn ? cloudBook.data : guestLifeList;
  const visits = useMemo(() => {
    const base = signedIn ? (cloudVisits.data ?? []) : (guestVisits.data ?? []);
    return signedIn ? mergeVisitsWithQueue(base, queuedCheckins) : base;
  }, [cloudVisits.data, guestVisits.data, queuedCheckins, signedIn]);

  const photoMap = useAllVisitPhotos();
  const photoScope = photoScopeFor(signedIn ? id : null);
  const localPhotoCount = useMemo(() => {
    const seenKeys = new Set<string>();
    let total = 0;
    for (const visit of visits) {
      const key = `${visit.placeId}|${visit.visitedOn}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      total += getVisitPhotos(photoMap, photoScope, visit.placeId, visit.visitedOn).length;
    }
    return total;
  }, [photoMap, photoScope, visits]);

  const collections = (signedIn ? cloudCollections.data : guestCollections.data) ?? [];
  const milestones = (signedIn ? cloudMilestones.data : guestMilestones.data) ?? [];

  const pandasById = useMemo(
    () => new Map((indexQuery.data ?? []).map((panda) => [panda.id, panda])),
    [indexQuery.data],
  );
  const catalog = indexQuery.data?.length ?? 0;
  const litPandas = useMemo(
    () => (lifeList?.entries ?? []).flatMap((entry) => pandasById.get(entry.pandaId) ?? []),
    [lifeList?.entries, pandasById],
  );
  const followedPandas = useMemo(
    () => [...(followed ?? [])].flatMap((pandaId) => pandasById.get(pandaId) ?? []),
    [followed, pandasById],
  );

  const litCount = lifeList?.entries.length ?? 0;
  const seenCount = lifeList?.seenCount ?? 0;
  const recognizedCount = lifeList?.recognizedCount ?? 0;
  const followedCount = followed?.size ?? 0;
  const followedVenueCount = followedVenues?.size ?? 0;
  // Only once both follow stores have loaded: a fan whose follows are still on their way, or whose followed
  // pandas the index has not resolved yet, must not be told they follow nothing.
  const followsNothing = followed !== null && followedVenues !== null && followedCount === 0 && followedVenueCount === 0;
  const placeCount = new Set(visits.map((visit) => visit.placeId)).size;
  const latestMilestone = milestones[0];
  const leadPanda = followedPandas[0] ?? litPandas[0];
  const checkinSummary = signedIn ? dailyCheckins.data : undefined;

  const coreFailed =
    (!indexQuery.isFetching && failedWithoutData(indexQuery)) ||
    (signedIn && !cloudBook.isFetching && failedWithoutData(cloudBook));

  const diarySubtitle =
    visits.length > 0
      ? localPhotoCount > 0
        ? `${visits.length} 次到访　${localPhotoCount} 张实拍`
        : `${visits.length} 次到访　${placeCount} 处场馆`
      : "记下逛园足迹";

  const checkinSpoken = checkinSummary
    ? `每日打卡，累计来过 ${checkinSummary.totalVisitDays} 天${checkinSummary.visitedToday ? "，今日已签" : ""}`
    : "每日打卡";

  return (
    <Animated.View entering={PAGE_ENTER} className="gap-stack">
      <PassportHeader signedIn={signedIn} email={email} leadPanda={leadPanda} />

      {coreFailed ? (
        <LoadFailed
          message="个人记录暂时打不开。"
          onRetry={() => {
            if (failedWithoutData(indexQuery)) void indexQuery.refetch();
            if (signedIn && failedWithoutData(cloudBook)) void cloudBook.refetch();
          }}
        />
      ) : (
        <View className="gap-stack-tight">
          <PressScale
            role="button"
            accessibilityLabel={`我的图鉴，已点亮 ${litCount} 只${catalog > 0 ? `，共 ${catalog} 只` : ""}`}
            onPress={() => router.push("/book")}
          >
            <LitCard
              accessible={false}
              met={litCount}
              catalog={catalog}
              seenCount={seenCount}
              recognizedCount={recognizedCount}
              visitedPlaces={placeCount}
              emptyHint={lifeList ? "在现场见到熊猫、在猜熊猫里认出它，或去过一处场馆，护照就开始点亮。" : undefined}
            />
          </PressScale>

          <View className={stacked ? "gap-stack-tight" : "flex-row gap-stack-tight"}>
            <PressScale
              role="button"
              accessibilityLabel={visits.length > 0 ? `看猫日记，${visits.length} 次到访` : "看猫日记"}
              onPress={() => router.push("/visits")}
              containerStyle={stacked ? undefined : { flex: 1, minWidth: 0 }}
            >
              <View className="gap-stack rounded-group bg-card p-inset" style={{ borderCurve: "continuous" }}>
                <View className="flex-row items-center justify-between gap-2">
                  <Icon icon={BookOpen} size="body" tone="tint" strokeWidth={1.9} />
                  <Chevron />
                </View>
                <View className="gap-hair-gap">
                  <Text variant="headline" numberOfLines={1}>
                    看猫日记
                  </Text>
                  <Text variant="footnote" className="text-muted-foreground tabular-nums" numberOfLines={1}>
                    {diarySubtitle}
                  </Text>
                </View>
              </View>
            </PressScale>

            <PressScale
              role="button"
              accessibilityLabel={checkinSpoken}
              onPress={() => router.push("/checkin")}
              containerStyle={stacked ? undefined : { flex: 1, minWidth: 0 }}
            >
              <View className="gap-stack rounded-group bg-card p-inset" style={{ borderCurve: "continuous" }}>
                <View className="flex-row items-center justify-between gap-2">
                  <Icon icon={CalendarHeart} size="body" tone="tint" strokeWidth={1.9} />
                  {checkinSummary?.visitedToday ? (
                    <Text variant="footnote" className="font-semibold text-primary">
                      今日已签
                    </Text>
                  ) : checkinSummary ? (
                    <Text variant="footnote" className="text-muted-foreground tabular-nums">
                      {`${checkinSummary.totalVisitDays.toLocaleString("zh-CN")} 天`}
                    </Text>
                  ) : (
                    <Chevron />
                  )}
                </View>
                <View className="gap-hair-gap">
                  <Text variant="headline" numberOfLines={1}>
                    每日打卡
                  </Text>
                  <View
                    className="flex-row items-center justify-between"
                    style={{ minHeight: 18 }}
                    onLayout={weekCircle.onLayout}
                    accessible={false}
                    aria-hidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    {week.map((day) => (
                      <DayCircle
                        key={day}
                        mark={checkinSummary ? dayMark(checkinSummary, day) : "none"}
                        size={weekCircle.size}
                        today={day === today}
                      />
                    ))}
                  </View>
                </View>
              </View>
            </PressScale>
          </View>
        </View>
      )}

      {coreFailed ? null : (
        <View className="gap-stack-tight">
          <View className="flex-row items-center justify-between gap-row">
            <Text variant="title" role="heading">
              我的关注
            </Text>
            {followedCount > 0 || followedVenueCount > 0 ? (
              <Pressable
                role="button"
                accessibilityLabel={followedCount > 0 ? `关注 ${followedCount} 只` : `关注 ${followedVenueCount} 处场馆`}
                onPress={() => router.push("/following")}
                hitSlop={8}
                className="min-h-11 flex-row items-center gap-1 active:opacity-70"
              >
                <Text variant="subheadline" className="font-semibold text-primary tabular-nums">
                  {followedCount > 0 ? `全部 ${followedCount}` : `场馆 ${followedVenueCount}`}
                </Text>
                <Chevron />
              </Pressable>
            ) : null}
          </View>
          {followedPandas.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-gutter"
              contentContainerClassName="gap-stack-tight px-gutter"
            >
              {followedPandas.slice(0, 10).map((panda) => (
                <PressScale
                  key={panda.id}
                  role="link"
                  accessibilityLabel={`查看${panda.name}`}
                  onPress={() => openPanda(panda.slug)}
                  className="items-center gap-1"
                  style={{ width: FOLLOW_THUMB }}
                >
                  <PandaThumb pandaId={panda.id} name={panda.name} size={FOLLOW_THUMB} />
                  <Text variant="footnote" className="w-full text-center font-medium" numberOfLines={1}>
                    {panda.name}
                  </Text>
                </PressScale>
              ))}
            </ScrollView>
          ) : followedVenueCount > 0 ? (
            <PressScale
              role="button"
              accessibilityLabel={`已关注 ${followedVenueCount} 处场馆`}
              onPress={() => router.push("/following")}
            >
              <View
                className="min-h-11 flex-row items-center justify-between rounded-group bg-card px-inset py-row"
                style={{ borderCurve: "continuous" }}
              >
                <Text variant="subheadline" className="text-muted-foreground tabular-nums">
                  {`已关注 ${followedVenueCount} 处场馆`}
                </Text>
                <Chevron />
              </View>
            </PressScale>
          ) : followsNothing ? (
            <PressScale role="link" accessibilityLabel="还没有关注的熊猫，去找熊猫" onPress={() => router.push("/find")}>
              <View
                className="min-h-11 flex-row items-center justify-between gap-row rounded-group bg-card px-inset py-row"
                style={{ borderCurve: "continuous" }}
              >
                <Text variant="subheadline" className="min-w-0 flex-1 text-muted-foreground">
                  还没有关注的熊猫
                </Text>
                <Text variant="subheadline" className="font-semibold text-primary">
                  去找熊猫
                </Text>
                <Chevron />
              </View>
            </PressScale>
          ) : null}
        </View>
      )}

      {milestonesOn || signedIn ? (
        <View className="gap-row">
          {milestonesOn ? (
            <PressScale
              role="button"
              accessibilityLabel={latestMilestone ? `里程碑，${latestMilestone.title}` : "里程碑"}
              onPress={() => router.push("/milestones")}
            >
              <View
                className="flex-row items-center gap-row rounded-group bg-card px-inset py-row"
                style={{ borderCurve: "continuous" }}
              >
                {latestMilestone?.subject.kind === "panda" ? (
                  <PandaThumb pandaId={latestMilestone.subject.id} name={latestMilestone.subject.name} size={MILESTONE_THUMB} />
                ) : (
                  <Icon icon={Flag} size="title3" tone="tint" strokeWidth={2} />
                )}
                <View className="min-w-0 flex-1 gap-hair-gap">
                  <Text variant="headline" numberOfLines={1}>
                    {latestMilestone ? `里程碑　${latestMilestone.title}` : "里程碑"}
                  </Text>
                  <Text variant="footnote" className="text-muted-foreground tabular-nums" numberOfLines={1}>
                    {latestMilestone
                      ? `${latestMilestone.subject.name}　${yearMonthLabel(latestMilestone.date)}　共 ${milestones.length} 项记录`
                      : "暂无记录"}
                  </Text>
                </View>
                <Chevron />
              </View>
            </PressScale>
          ) : null}
          {signedIn ? <YearReviewBanner /> : null}
        </View>
      ) : null}

      <ListSection>
        <ListCell
          label="我的合集"
          icon={FolderHeart}
          meta={collections.length > 0 ? `${collections.length} 个合集` : undefined}
          accessibilityLabel={collections.length > 0 ? `我的合集，${collections.length}` : "我的合集"}
          href="/collections"
        />
        <ListCell
          label="通知与提醒"
          icon={Bell}
          meta={inbox.data ? `${inbox.data} 条未读` : undefined}
          href="/notifications"
        />
        <ListCell
          label="我的纠错"
          icon={FilePen}
          meta={formatCount(contributions.data)}
          href="/contributions"
          last
        />
      </ListSection>
    </Animated.View>
  );
}

export default function MeScreen() {
  const { state } = useSession();
  const insets = useSafeAreaInsets();
  const bottom = useBottomClearance();
  const refreshControl = usePullToRefresh();
  const top = ROOT_TITLE_IN_COLUMN ? insets.top + BARLESS_TOP : 0;

  return (
    <>
      <StatusBarCover />
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-section px-gutter"
        refreshControl={refreshControl}
        contentContainerStyle={[PAGE_COLUMN, { paddingTop: top, paddingBottom: bottom }]}
      >
        <Stack.Screen
          options={{
            title: "我的",
            ...(Platform.OS === "ios" ? { headerRight: () => <SettingsAction /> } : NO_WEB_BAR_TITLE),
          }}
        />
        {ROOT_TITLE_IN_COLUMN ? (
          <View className="flex-row items-center justify-between gap-row">
            <Text variant="display" role="heading" aria-level={1}>
              我的
            </Text>
            <SettingsAction />
          </View>
        ) : null}
        {state.status === "loading" ? (
          <View className="gap-stack" accessibilityLabel="正在加载">
            <Skeleton className="h-12 w-full rounded-control" />
            <Skeleton className="h-40 w-full rounded-card" />
            <View className="flex-row gap-3">
              <Skeleton className="h-28 flex-1 rounded-group" />
              <Skeleton className="h-28 flex-1 rounded-group" />
            </View>
            <Skeleton className="h-36 w-full rounded-group" />
          </View>
        ) : state.status === "unavailable" ? (
          <Card className="flex-row items-center gap-row rounded-group p-inset">
            <ProfileAvatar name={null} size={HEADER_AVATAR} quiet />
            <Text variant="subheadline" className="min-w-0 flex-1 text-muted-foreground">
              账号暂时不可用，请稍后再试。
            </Text>
          </Card>
        ) : (
          <BentoDashboard
            signedIn={state.status === "signedIn"}
            email={state.status === "signedIn" ? state.email : null}
          />
        )}
      </ScrollView>
    </>
  );
}
