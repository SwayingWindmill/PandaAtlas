import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNetworkState } from "expo-network";
import { router, useNavigation } from "expo-router";
import { useLayoutEffect, useMemo, useState } from "react";
import { ActionSheetIOS, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chevron, useStacked } from "@/components/grouped-list";
import { Icon } from "@/components/icon";
import { Ellipsis } from "@/components/icons";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { PandaThumb } from "@/components/panda-thumb";
import { ScreenState } from "@/components/screen-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { PAGE_ENTER } from "@/design/motion";
import {
  guestSeenEntriesQueryOptions,
  guestVisitsQueryOptions,
  removeGuestVisit,
} from "@/features/engagement/guest-store";
import { localToday, seenEntriesQueryOptions } from "@/features/engagement/seen";
import { institutionListQueryOptions, institutionQueryOptions } from "@/features/institutions/institutions";
import { openPanda } from "@/features/pandas/panda-row";
import {
  type PandaListItem,
  pandaIndexQueryOptions,
  placeName,
  placesQueryOptions,
} from "@/features/pandas/pandas";
import { longDate } from "@/features/pandas/profile";
import { useAccount } from "@/features/session/account";
import { useSession } from "@/features/session/session";
import { SouvenirTicket } from "@/features/visits/souvenir-ticket";
import { groupVisitsByYear, matchSeenPandasForVisit } from "@/features/visits/visit-diary";
import {
  flushOfflineCheckins,
  isQueuedVisitId,
  mergeSeenWithQueue,
  mergeVisitsWithQueue,
  queueKeyFromVisitId,
  removeOfflineCheckin,
  useQueuedCheckins,
} from "@/features/visits/offline-checkin-queue";
import { VisitPhotoCollage } from "@/features/visits/visit-photo-collage";
import {
  type LocalVisitPhoto,
  clearVisitPhotos,
  photoScopeFor,
  useAllVisitPhotos,
} from "@/features/visits/visit-photos";
import { getVisitPhotos } from "@/features/visits/visit-photos-model";
import { type Visit, removeVisit, visitsQueryKey, visitsQueryOptions } from "@/features/visits/visits";
import { failedWithoutData } from "@/lib/query-failed";
import { PAGE_COLUMN } from "@/lib/surface";
import { useRefetchOnFocus } from "@/lib/use-focus-refetch";
import { cn } from "@/lib/utils";

function StatCell({
  label,
  value,
  stacked,
  divider,
}: {
  label: string;
  value: string;
  stacked: boolean;
  divider: boolean;
}) {
  return (
    <View className={cn(stacked ? undefined : "min-w-0 flex-1 flex-row items-stretch")}>
      {!stacked && divider ? <View className="my-2 w-hairline bg-border" /> : null}
      <View
        accessible
        accessibilityLabel={`${label} ${value}`}
        className={cn(
          stacked
            ? "flex-row items-center justify-between gap-3 py-1.5"
            : "min-w-0 flex-1 items-center justify-center px-1.5 py-2",
        )}
      >
        <Text variant="footnote" className="font-medium text-muted-foreground" numberOfLines={1}>
          {label}
        </Text>
        <Text
          variant="stat"
          className={cn("tabular-nums", !stacked && "mt-0.5")}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

function VisitTimelineCard({
  visit,
  placeLabel,
  institutionSlug,
  placeSlug,
  matchedPandas,
  photos,
  isLatest,
  isQueued,
  last,
  today,
  onOpenTicket,
  onOpenMenu,
}: {
  visit: Visit;
  placeLabel: string;
  institutionSlug: string | null;
  placeSlug: string | null;
  matchedPandas: PandaListItem[];
  photos: readonly LocalVisitPhoto[];
  isLatest: boolean;
  isQueued: boolean;
  last: boolean;
  today: string;
  onOpenTicket: () => void;
  onOpenMenu: () => void;
}) {
  const canOpenPlace = Boolean(institutionSlug || placeSlug);
  const openPlace = () => {
    if (institutionSlug) router.push({ pathname: "/institutions/[slug]", params: { slug: institutionSlug } });
    else if (placeSlug) router.push({ pathname: "/places/[slug]", params: { slug: placeSlug } });
  };

  return (
    <View className="flex-row gap-3">
      <View className="w-5 items-center pt-3.5" aria-hidden importantForAccessibility="no-hide-descendants">
        <View className={cn("size-2.5 rounded-pill", isLatest ? "bg-graphic" : "bg-tertiary-foreground")} />
        {last ? null : <View className="mt-1.5 w-hairline flex-1 bg-border" />}
      </View>

      <View className={cn("min-w-0 flex-1", !last && "pb-3")}>
        <View
          className="gap-2 rounded-group bg-card p-inset dark:border-hairline dark:border-border"
          style={{ borderCurve: "continuous" }}
        >
          <View className="flex-row items-center justify-between gap-2">
            <View className="min-w-0 flex-1 flex-wrap flex-row items-center gap-2">
              <Text
                variant="footnote"
                className={cn("font-semibold tabular-nums", isLatest ? "text-primary" : "text-muted-foreground")}
              >
                {longDate(visit.visitedOn)}
              </Text>
              {isQueued ? (
                <Text variant="footnote" className="font-semibold text-warning">
                  暂存本机
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onOpenMenu}
              role="button"
              hitSlop={6}
              accessibilityLabel={`管理${longDate(visit.visitedOn)}去${placeLabel}的记录`}
              className="-my-2 -mr-2 size-11 items-center justify-center rounded-pill active:opacity-60"
            >
              <Icon icon={Ellipsis} size="body" tone="secondary" />
            </Pressable>
          </View>

          {canOpenPlace ? (
            <Pressable
              role="link"
              accessibilityLabel={`查看${placeLabel}`}
              onPress={openPlace}
              className="-my-1.5 min-h-11 justify-center self-start active:opacity-70"
            >
              <Text variant="headline">{placeLabel}</Text>
            </Pressable>
          ) : (
            <Text variant="headline">{placeLabel}</Text>
          )}

          {visit.note ? (
            <Text variant="subheadline" className="text-muted-foreground">
              {`「${visit.note}」`}
            </Text>
          ) : null}

          {photos.length > 0 ? <VisitPhotoCollage photos={photos} compact /> : null}

          {matchedPandas.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-2 pt-0.5"
            >
              {matchedPandas.map((panda) => (
                <Pressable
                  key={panda.id}
                  role="link"
                  accessibilityLabel={`查看${panda.name}`}
                  onPress={() => openPanda(panda.slug)}
                  className="min-h-11 flex-row items-center gap-1.5 rounded-pill bg-background py-1 pr-3 pl-1.5 active:opacity-75"
                  style={{ borderCurve: "continuous" }}
                >
                  <PandaThumb pandaId={panda.id} name={panda.name} size={26} />
                  <Text variant="footnote" className="font-semibold" numberOfLines={1}>
                    {panda.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : institutionSlug && visit.visitedOn === today ? (
            <Pressable
              role="link"
              accessibilityLabel={`去补记在${placeLabel}见过的熊猫`}
              onPress={() =>
                router.push({ pathname: "/institutions/[slug]/checkin", params: { slug: institutionSlug } })
              }
              className="min-h-11 flex-row items-center gap-0.5 self-start active:opacity-70"
            >
              <Text variant="footnote" className="font-semibold text-primary">
                顺手补记当天见过的熊猫
              </Text>
              <Chevron />
            </Pressable>
          ) : null}

          <Pressable
            role="button"
            accessibilityLabel={`查看${longDate(visit.visitedOn)}${placeLabel}的纪念票根`}
            onPress={onOpenTicket}
            className="-mb-1.5 min-h-11 flex-row items-center gap-0.5 self-start active:opacity-70"
          >
            <Text variant="footnote" className="font-semibold text-primary">
              查看纪念票根
            </Text>
            <Chevron />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function VisitsScreen() {
  const { state: session } = useSession();
  const { accountId } = useAccount();
  const signedIn = accountId !== null;
  const signedOut = session.status === "signedOut";
  const queryClient = useQueryClient();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const network = useNetworkState();
  const isOffline = network.isConnected === false || network.isInternetReachable === false;
  const [removeFailed, setRemoveFailed] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [actionSheet, setActionSheet] = useState<{ visit: Visit; step: "menu" | "confirm" } | null>(null);
  const [ticketVisit, setTicketVisit] = useState<Visit | null>(null);
  const stacked = useStacked();
  const today = localToday();
  const photoScope = photoScopeFor(signedIn ? accountId : null);
  const photoMap = useAllVisitPhotos();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          role="link"
          accessibilityLabel="足迹地图"
          onPress={() => router.push({ pathname: "/map", params: { filter: "visited" } })}
          hitSlop={6}
          className="mr-1 min-h-11 justify-center px-2 active:opacity-60"
        >
          <Text variant="subheadline" className="font-semibold text-primary" numberOfLines={1}>
            足迹地图
          </Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  const remoteList = useQuery({ ...visitsQueryOptions(accountId ?? ""), enabled: signedIn });
  const guestList = useQuery({ ...guestVisitsQueryOptions(), enabled: signedOut });
  const list = signedOut ? guestList : remoteList;
  const queuedCheckins = useQueuedCheckins(signedIn ? accountId : null);

  const remoteSeen = useQuery({ ...seenEntriesQueryOptions(accountId ?? ""), enabled: signedIn });
  const guestSeen = useQuery({ ...guestSeenEntriesQueryOptions(), enabled: signedOut });
  const serverSeenEntries = (signedOut ? guestSeen.data : remoteSeen.data) ?? [];
  const seenEntries = signedIn ? mergeSeenWithQueue(serverSeenEntries, queuedCheckins) : serverSeenEntries;

  const placeList = useQuery(placesQueryOptions());
  const pandaIndex = useQuery(pandaIndexQueryOptions());
  const institutionList = useQuery(institutionListQueryOptions());

  useRefetchOnFocus(remoteList.refetch, signedIn);
  useRefetchOnFocus(remoteSeen.refetch, signedIn);

  const hasQueued = signedIn && queuedCheckins.length > 0;
  const queuedKeyByPlaceDay = useMemo(
    () => new Map(queuedCheckins.map((item) => [`${item.placeId}|${item.visitedOn}`, item.key])),
    [queuedCheckins],
  );
  const baseVisits = list.data ?? (hasQueued ? [] : null);
  const visits = baseVisits && placeList.data ? (signedIn ? mergeVisitsWithQueue(baseVisits, queuedCheckins) : baseVisits) : null;
  const placesById = placeList.data;

  const pandaIndexById = useMemo(
    () => new Map((pandaIndex.data ?? []).map((panda) => [panda.id, panda])),
    [pandaIndex.data],
  );
  const institutionSlugById = useMemo(
    () => new Map((institutionList.data ?? []).map((inst) => [inst.institutionId, inst.slug])),
    [institutionList.data],
  );

  const failed =
    session.status === "unavailable" ||
    (!hasQueued && !list.isFetching && failedWithoutData(list)) ||
    failedWithoutData(placeList);

  async function syncNow() {
    if (!accountId || syncingQueue) return;
    setSyncingQueue(true);
    try {
      await flushOfflineCheckins(accountId);
    } finally {
      setSyncingQueue(false);
    }
  }

  async function cleanupPhotosAfterRemoval(visit: Visit) {
    const stillHasPlaceDay = visits?.some(
      (item) =>
        item.checkinId !== visit.checkinId &&
        item.placeId === visit.placeId &&
        item.visitedOn === visit.visitedOn,
    );
    if (!stillHasPlaceDay) {
      await clearVisitPhotos(photoScope, visit.placeId, visit.visitedOn).catch(() => undefined);
    }
  }

  const seenIdSet = useMemo(() => new Set(seenEntries.map((entry) => entry.pandaId)), [seenEntries]);

  function placeLabelFor(visit: Visit): string {
    const place = placesById?.get(visit.placeId);
    return placeName(place) ?? place?.nameEn ?? place?.slug ?? "一个地点";
  }

  function openVisitMenu(visit: Visit) {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: `${longDate(visit.visitedOn)} · ${placeLabelFor(visit)}`,
          options: ["查看纪念票根", "删除这条记录", "取消"],
          destructiveButtonIndex: 1,
          cancelButtonIndex: 2,
        },
        (index) => {
          if (index === 0) setTicketVisit(visit);
          else if (index === 1) setActionSheet({ visit, step: "confirm" });
        },
      );
      return;
    }
    setActionSheet({ visit, step: "menu" });
  }

  async function remove(visit: Visit): Promise<boolean> {
    setRemoveFailed(false);
    try {
      if (signedOut) {
        await removeGuestVisit(visit.checkinId);
        await cleanupPhotosAfterRemoval(visit);
        return true;
      }
      const queuedKey = isQueuedVisitId(visit.checkinId)
        ? queueKeyFromVisitId(visit.checkinId)
        : queuedKeyByPlaceDay.get(`${visit.placeId}|${visit.visitedOn}`);
      if (isQueuedVisitId(visit.checkinId)) {
        if (queuedKey) await removeOfflineCheckin(queuedKey);
        await cleanupPhotosAfterRemoval(visit);
        return true;
      }
      await removeVisit(visit.checkinId);
      if (queuedKey) await removeOfflineCheckin(queuedKey);
      await cleanupPhotosAfterRemoval(visit);
      if (accountId) {
        const queryKey = visitsQueryKey(accountId);
        await queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData<Visit[]>(queryKey, (current) =>
          current?.filter((item) => item.checkinId !== visit.checkinId),
        );
        void queryClient.invalidateQueries({ queryKey: ["private", accountId, "book"] });
        void queryClient.invalidateQueries({ queryKey: ["private", accountId, "me-book"] });
        void queryClient.invalidateQueries({ queryKey: ["private", accountId, "milestones"] });
      }
      return true;
    } catch {
      setRemoveFailed(true);
      return false;
    }
  }

  async function confirmAndRemove() {
    if (!actionSheet || removing) return;
    const target = actionSheet.visit;
    setRemoving(true);
    try {
      const ok = await remove(target);
      setActionSheet(null);
      if (ok && ticketVisit?.checkinId === target.checkinId) {
        setTicketVisit(null);
      }
    } finally {
      setRemoving(false);
    }
  }

  const placeCount = visits ? new Set(visits.map((visit) => visit.placeId)).size : 0;
  const seenCount = seenIdSet.size;
  const yearGroups = useMemo(() => (visits ? groupVisitsByYear(visits) : []), [visits]);

  const ticketPlace = ticketVisit && placesById ? placesById.get(ticketVisit.placeId) : undefined;
  const ticketInstitutionSlug = ticketPlace?.institutionId
    ? (institutionSlugById.get(ticketPlace.institutionId) ?? null)
    : null;
  const ticketInstitutionQuery = useQuery({
    ...institutionQueryOptions(ticketInstitutionSlug ?? ""),
    enabled: Boolean(ticketVisit && ticketInstitutionSlug),
  });
  const ticketPlaceLabel = ticketVisit ? placeLabelFor(ticketVisit) : "";
  const ticketMatchedPandas = useMemo(
    () => (ticketVisit ? matchSeenPandasForVisit(ticketVisit, seenEntries, pandaIndexById) : []),
    [pandaIndexById, seenEntries, ticketVisit],
  );
  const ticketPhotos = ticketVisit
    ? getVisitPhotos(photoMap, photoScope, ticketVisit.placeId, ticketVisit.visitedOn)
    : [];
  const ticketInstitutionId = ticketPlace?.institutionId ?? null;
  let ticketVisitCount = 1;
  if (ticketVisit && visits) {
    const count = visits.filter((item) => {
      const sameTarget = ticketInstitutionId
        ? placesById?.get(item.placeId)?.institutionId === ticketInstitutionId
        : item.placeId === ticketVisit.placeId;
      if (!sameTarget) return false;
      return (
        item.visitedOn < ticketVisit.visitedOn ||
        (item.visitedOn === ticketVisit.visitedOn && item.createdAt <= ticketVisit.createdAt)
      );
    }).length;
    ticketVisitCount = Math.max(1, count);
  }
  const ticketInstitution = ticketInstitutionQuery.data ?? {
    slug: ticketInstitutionSlug ?? ticketPlace?.slug ?? ticketVisit?.placeId ?? "",
    name: ticketPlaceLabel,
    meta: "",
    residents: ticketMatchedPandas,
  };
  const sheetVisit = actionSheet?.visit ?? null;
  const sheetPlaceLabel = sheetVisit ? placeLabelFor(sheetVisit) : "";
  const sheetPhotos = sheetVisit
    ? getVisitPhotos(photoMap, photoScope, sheetVisit.placeId, sheetVisit.visitedOn)
    : [];

  return (
    <Page title="看猫日记" prominent>
      {failed ? (
        <LoadFailed
          message="到访记录暂时打不开。"
          onRetry={() => {
            if (failedWithoutData(list)) void list.refetch();
            if (failedWithoutData(placeList)) void placeList.refetch();
          }}
        />
      ) : visits === null ? (
        <View className="gap-section" accessibilityLabel="正在加载到访记录">
          <View className="flex-row gap-row">
            <Skeleton className="h-16 flex-1 rounded-tile" />
            <Skeleton className="h-16 flex-1 rounded-tile" />
            <Skeleton className="h-16 flex-1 rounded-tile" />
          </View>
          <Skeleton className="h-44 w-full rounded-group" />
        </View>
      ) : visits.length === 0 ? (
        <ScreenState
          message="还没有到访记录。去场馆主页点「去过打卡」，把逛园记录和见过的熊猫收进这里。"
          actionLabel="浏览基地和动物园"
          onAction={() => router.push("/institutions")}
        />
      ) : (
        <Animated.View entering={PAGE_ENTER} className="gap-section">
          <View
            className={cn(
              "border-t-hairline border-b-hairline border-border py-0.5",
              stacked ? "gap-1 py-1.5" : "flex-row items-stretch",
            )}
          >
            <StatCell label="到访" value={`${visits.length} 次`} stacked={stacked} divider={false} />
            <StatCell label="去过的地方" value={`${placeCount} 个`} stacked={stacked} divider />
            <StatCell label="现场见过" value={`${seenCount} 只`} stacked={stacked} divider />
          </View>

          {hasQueued ? (
            <View
              className={cn(
                "gap-2 rounded-group bg-highlight-soft px-4 py-3 dark:border-hairline dark:border-border",
                stacked ? "items-start" : "flex-row items-center justify-between",
              )}
              style={{ borderCurve: "continuous" }}
            >
              <View className="min-w-0 flex-1 gap-0.5">
                <Text variant="headline" className="text-primary tabular-nums">
                  {`${queuedCheckins.length} 条打卡暂存本机`}
                </Text>
                <Text variant="footnote" className="text-muted-foreground">
                  {isOffline ? "待联网后自动同步" : "网络已恢复，可点按立即同步"}
                </Text>
              </View>
              {isOffline ? null : (
                <Pressable
                  role="button"
                  accessibilityLabel="立即同步暂存打卡"
                  disabled={syncingQueue}
                  onPress={() => void syncNow()}
                  className="min-h-11 justify-center rounded-control bg-card px-3 active:opacity-70 dark:border-hairline dark:border-border"
                  style={{ borderCurve: "continuous" }}
                >
                  <Text variant="footnote" className="font-semibold text-primary">
                    {syncingQueue ? "正在同步…" : "立即同步"}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : null}

          {removeFailed ? (
            <Text variant="footnote" className="px-inset text-destructive" accessibilityLiveRegion="polite">
              没能移除，请再试一次。
            </Text>
          ) : null}

          <View className="gap-section-tight">
            {yearGroups.map((group, groupIndex) => (
              <View key={group.year} className="gap-2.5">
                <Text variant="footnote" role="heading" className="px-1 text-muted-foreground tabular-nums">
                  {`${group.year} 年看猫手账　${group.visits.length} 次`}
                </Text>
                <View>
                  {group.visits.map((visit, index) => {
                    const place = placesById?.get(visit.placeId);
                    const placeLabel = placeLabelFor(visit);
                    const institutionSlug = place?.institutionId
                      ? (institutionSlugById.get(place.institutionId) ?? null)
                      : null;
                    const matchedPandas = matchSeenPandasForVisit(visit, seenEntries, pandaIndexById);
                    const photos = getVisitPhotos(photoMap, photoScope, visit.placeId, visit.visitedOn);
                    return (
                      <VisitTimelineCard
                        key={visit.checkinId}
                        visit={visit}
                        placeLabel={placeLabel}
                        institutionSlug={institutionSlug}
                        placeSlug={place?.slug ?? null}
                        matchedPandas={matchedPandas}
                        photos={photos}
                        isLatest={groupIndex === 0 && index === 0}
                        isQueued={isQueuedVisitId(visit.checkinId) || queuedKeyByPlaceDay.has(`${visit.placeId}|${visit.visitedOn}`)}
                        last={index === group.visits.length - 1}
                        today={today}
                        onOpenTicket={() => setTicketVisit(visit)}
                        onOpenMenu={() => openVisitMenu(visit)}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
          </View>

          <Text variant="footnote" className="text-center text-muted-foreground">
            实拍仅存本机，可随时导出纪念票根保存
          </Text>
        </Animated.View>
      )}

      <Modal
        visible={Boolean(actionSheet)}
        transparent
        animationType="fade"
        onRequestClose={() => (removing ? undefined : setActionSheet(null))}
      >
        <View className="flex-1 justify-end px-gutter pb-8">
          <Pressable
            accessibilityLabel="关闭"
            onPress={() => (removing ? undefined : setActionSheet(null))}
            className="absolute inset-0 bg-glass-fallback"
          />
          {sheetVisit && actionSheet ? (
            <View
              role="dialog"
              className="gap-2.5 rounded-card bg-card p-inset dark:border-hairline dark:border-border"
              style={[PAGE_COLUMN, { borderCurve: "continuous" }]}
            >
              {actionSheet.step === "menu" ? (
                <>
                  <Text variant="footnote" className="px-1 text-center text-muted-foreground tabular-nums">
                    {`${longDate(sheetVisit.visitedOn)} · ${sheetPlaceLabel}`}
                  </Text>
                  <Button
                    variant="secondary"
                    onPress={() => {
                      const target = sheetVisit;
                      setActionSheet(null);
                      setTicketVisit(target);
                    }}
                  >
                    <Text>查看纪念票根</Text>
                  </Button>
                  <Button
                    variant="destructive"
                    accessibilityLabel={`删除${longDate(sheetVisit.visitedOn)}去${sheetPlaceLabel}的记录`}
                    onPress={() => setActionSheet({ visit: sheetVisit, step: "confirm" })}
                  >
                    <Text>删除这条记录</Text>
                  </Button>
                  <Button variant="plain" onPress={() => setActionSheet(null)}>
                    <Text>取消</Text>
                  </Button>
                </>
              ) : (
                <>
                  <View className="gap-1 px-1 pb-1">
                    <Text variant="headline" role="heading">
                      删除这条记录？
                    </Text>
                    <Text variant="subheadline" className="text-muted-foreground">
                      {sheetPhotos.length > 0
                        ? `${longDate(sheetVisit.visitedOn)}去${sheetPlaceLabel}的到访记录，以及附带的 ${sheetPhotos.length} 张本机实拍都会被删除。`
                        : `${longDate(sheetVisit.visitedOn)}去${sheetPlaceLabel}的到访记录会被删除。`}
                    </Text>
                  </View>
                  <Button variant="destructive" disabled={removing} onPress={() => void confirmAndRemove()}>
                    <Text>{removing ? "正在删除…" : "确认删除"}</Text>
                  </Button>
                  <Button variant="plain" disabled={removing} onPress={() => setActionSheet(null)}>
                    <Text>取消</Text>
                  </Button>
                </>
              )}
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={Boolean(ticketVisit)}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setTicketVisit(null)}
      >
        <ScrollView
          className="flex-1 bg-background"
          contentContainerClassName="px-gutter pt-6"
          contentContainerStyle={[PAGE_COLUMN, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}
        >
          {ticketVisit ? (
            <SouvenirTicket
              institution={ticketInstitution}
              facilityName={ticketPlaceLabel}
              visitedOn={ticketVisit.visitedOn}
              visitCount={ticketVisitCount}
              note={ticketVisit.note ?? null}
              photos={ticketPhotos}
              newlyLitPandas={ticketMatchedPandas}
              seenIds={seenIdSet}
              queuedOffline={
                isQueuedVisitId(ticketVisit.checkinId) ||
                queuedKeyByPlaceDay.has(`${ticketVisit.placeId}|${ticketVisit.visitedOn}`)
              }
              showVisitsLink={false}
              doneLabel="返回看猫日记"
              onOpenPanda={(pandaSlug) => {
                setTicketVisit(null);
                openPanda(pandaSlug);
              }}
              onDone={() => setTicketVisit(null)}
            />
          ) : null}
        </ScrollView>
      </Modal>
    </Page>
  );
}
