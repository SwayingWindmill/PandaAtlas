import { useQuery } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { type ComponentProps, useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FlatList, Keyboard, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { MapPin, PawPrint, ScanFace, type LucideIcon } from "@/components/icons";
import { LinkList } from "@/components/link-list";
import { LoadFailed } from "@/components/load-failed";
import { BARLESS_TOP, ROOT_TITLE_IN_COLUMN } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { StatusBarCover } from "@/components/status-bar-cover";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { ClockRow, ClockStrip, FilterStrip, HomeRow, WallRow, YearRow, YearStrip, useWallColumns } from "@/features/find/find-rows";
import {
  EVERY_FACE,
  type FindRow,
  type FindView,
  faceRows,
  filterFaces,
  homeRows,
  matchPlaces,
  resultRows,
  yearRows,
} from "@/features/find/rows";
import { useTwins } from "@/features/find/twins";
import { institutionListQueryOptions } from "@/features/institutions/institutions";
import { useNow } from "@/features/my-panda/store";
import { fameSlugs } from "@/features/onboarding/suggestions";
import { FACE } from "@/features/pandas/face";
import { PandaRow, openPanda } from "@/features/pandas/panda-row";
import { pandaIndexQueryOptions, placesQueryOptions, searchPandas } from "@/features/pandas/pandas";
import { usePopularPandas } from "@/features/pandas/popular";
import { recordSearch } from "@/features/pandas/recent";
import { RecentSearches, RecentViews } from "@/features/pandas/recent-blocks";
import { SearchField } from "@/features/pandas/search-field";
import { useBottomClearance } from "@/lib/bottom-clearance";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { PAGE_COLUMN } from "@/lib/surface";

/** iOS searches from the system bar under the large title; Android and the web keep a field in the page. */
const SYSTEM_SEARCH = Platform.OS === "ios";
const PLACEHOLDER = "名字、拼音或动物园";
/** How often a jump looks where it has landed, how many times at most, and how many times without a move are enough. */
const LANDING_MS = 100;
const LANDINGS = 20;
const STILL = 2;
type SearchBarRef = NonNullable<ComponentProps<typeof Stack.SearchBar>["ref"]>;

const VIEWS = [
  { value: "homes", label: "在哪里" },
  { value: "years", label: "哪年生" },
  { value: "all", label: "全部" },
] as const satisfies readonly { value: FindView; label: string }[];

const LINKS = [
  { label: "两只熊猫是什么关系", href: "/relationship" },
  { label: "从国外回来的熊猫", href: "/returning" },
  { label: "怎么看脸认熊猫", href: "/learn" },
] as const;

const NOTES: Record<FindView, string> = {
  homes:
    "住处是最后一次核实的记录，不是实时位置。只列了名单上写明住处的在世熊猫，其他的在“全部”里找。在做什么是按野外大熊猫的作息推算的，作息来自 WWF 中国。",
  years: "只列了名单上写明出生年份的熊猫，其他的在“全部”里找。",
  all: "有些熊猫是否在世、是雄是雌、有没有双胞胎只写在资料页里，这里筛不出来。",
};

function QuietLink({ icon, label, role, onPress }: { icon: LucideIcon; label: string; role: "link" | "button"; onPress: () => void }) {
  return (
    <Pressable role={role} accessibilityLabel={label} onPress={onPress} className="min-h-11 flex-row items-center gap-1.5 active:opacity-60">
      <Icon icon={icon} size="subhead" tone="label" strokeWidth={2} />
      <Text variant="subheadline" className="font-semibold underline">
        {label}
      </Text>
    </Pressable>
  );
}

const openIdentify = () => router.push("/identify");

export default function FindScreen() {
  const bottom = useBottomClearance();
  const refreshControl = usePullToRefresh();
  const insets = useSafeAreaInsets();
  // Off iOS a tab root has no bar, so the column clears the status bar itself.
  // The list runs under the status bar, and on iOS under the bar with the search field too.
  const covered = Math.max(useHeaderHeight(), insets.top);
  const top = ROOT_TITLE_IN_COLUMN ? insets.top + BARLESS_TOP : 0;
  const now = useNow();
  const columns = useWallColumns();

  const { data: pandas, isError: failed, refetch } = useQuery(pandaIndexQueryOptions());
  const { data: places } = useQuery(placesQueryOptions());
  const { data: institutions } = useQuery(institutionListQueryOptions());
  const { rows: popular } = usePopularPandas(pandas);
  const twins = useTwins();

  const [view, setView] = useState<FindView>("homes");
  const [filter, setFilter] = useState(EVERY_FACE);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const typed = useDeferredValue(query).trim();
  const searching = searchOpen || query !== "";
  const searchBar: SearchBarRef = useRef(null);
  const list = useRef<FlatList<FindRow>>(null);

  const homes = useMemo(() => (pandas && places ? homeRows(pandas, places, now) : []), [pandas, places, now]);
  const years = useMemo(() => (pandas ? yearRows(pandas) : []), [pandas]);
  const faces = useMemo(() => (pandas ? filterFaces(pandas, filter, twins) : []), [pandas, filter, twins]);
  const found = useMemo(() => (pandas && typed ? searchPandas(pandas, typed, fameSlugs(popular)) : []), [pandas, typed, popular]);
  const foundPlaces = useMemo(() => matchPlaces(institutions ?? [], typed), [institutions, typed]);
  const rows = useMemo(() => {
    if (searching) return resultRows(found);
    return view === "homes" ? homes : view === "years" ? years : faceRows(faces, columns);
  }, [searching, found, view, homes, years, faces, columns]);

  const venueOf = useMemo(() => {
    const venues = new Map((institutions ?? []).map((institution) => [institution.institutionId, institution.slug]));
    return new Map([...(places?.values() ?? [])].flatMap((place) => {
      const venue = place.institutionId ? venues.get(place.institutionId) : undefined;
      return venue ? [[place.slug, venue] as const] : [];
    }));
  }, [institutions, places]);

  const openVenue = (slug: string) => router.push({ pathname: "/institutions/[slug]", params: { slug } });
  /**
   * Rows far down are not measured yet and move as they are, so a jump goes near first and then to the row again
   * until it stays put. Other rows, or a finger on the list, end it.
   */
  const landing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scrolledTo = useRef(0);
  const unmeasured = useRef(false);
  const stopLanding = () => clearTimeout(landing.current);
  const land = (index: number, left: number, still: number) => {
    const before = scrolledTo.current;
    unmeasured.current = false;
    list.current?.scrollToIndex({ index, viewOffset: covered, animated: false });
    landing.current = setTimeout(() => {
      const moved = unmeasured.current || Math.abs(scrolledTo.current - before) > 1;
      if (left > 0 && still < STILL) land(index, left - 1, moved ? 0 : still + 1);
    }, LANDING_MS);
  };
  const jumpTo = (key: string) => {
    stopLanding();
    const index = rows.findIndex((row) => row.key === key);
    if (index >= 0) land(index, LANDINGS, 0);
  };
  useLayoutEffect(() => () => clearTimeout(landing.current), [rows]);
  const search = (text: string) => {
    setQuery(text);
    searchBar.current?.setText(text);
  };
  const closeSearch = () => {
    Keyboard.dismiss();
    setQuery("");
    setSearchOpen(false);
  };
  const remember = () => void recordSearch(query);

  const title = ROOT_TITLE_IN_COLUMN ? <Text variant="display">找熊猫</Text> : null;
  const systemSearch = SYSTEM_SEARCH ? (
    <Stack.SearchBar
      ref={searchBar}
      placement="stacked"
      hideWhenScrolling={false}
      obscureBackground={false}
      placeholder={PLACEHOLDER}
      autoCapitalize="none"
      onFocus={() => setSearchOpen(true)}
      onChangeText={(event) => setQuery(event.nativeEvent.text)}
      onCancelButtonPress={closeSearch}
    />
  ) : null;

  if (!pandas) {
    return (
      <>
        {systemSearch}
        <StatusBarCover />
        <FlatList
          data={[]}
          renderItem={() => null}
          className="flex-1 bg-background"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ paddingTop: top, paddingBottom: bottom }}
          ListHeaderComponent={
            <View className="gap-stack px-gutter" style={PAGE_COLUMN}>
              {title}
              {failed ? (
                <LoadFailed message="熊猫名单暂时打不开。" onRetry={() => void refetch()} />
              ) : (
                <View className="gap-stack" accessibilityLabel="正在加载熊猫名单">
                  {SYSTEM_SEARCH ? null : <Skeleton className="h-11 rounded-control" />}
                  {[0, 1, 2].map((row) => (
                    <View key={row} className="gap-row">
                      <Skeleton className="h-6 w-40 rounded-pill" />
                      <View className="flex-row gap-row">
                        {[0, 1, 2, 3].map((face) => <Skeleton key={face} className="rounded-full" style={{ width: FACE, height: FACE }} />)}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          }
        />
      </>
    );
  }

  const header = (
    <View className="gap-stack px-gutter pb-inset" style={PAGE_COLUMN}>
      {title}
      {SYSTEM_SEARCH ? null : (
        <View className="flex-row items-center gap-row">
          <View className="min-w-0 flex-1">
            <SearchField value={query} onChange={setQuery} onFocus={() => setSearchOpen(true)} placeholder={PLACEHOLDER} />
          </View>
          {searching ? (
            <Pressable role="button" accessibilityLabel="取消搜索" onPress={closeSearch} className="min-h-11 justify-center active:opacity-60">
              <Text variant="body" className="font-semibold">取消</Text>
            </Pressable>
          ) : null}
        </View>
      )}
      {searching ? (
        typed ? (
          <>
            {foundPlaces.length > 0 ? (
              <View>
                <Text variant="title" className="pb-stack-tight">看熊猫的地方</Text>
                {foundPlaces.map(({ slug, name }) => (
                  <Pressable
                    key={slug}
                    role="link"
                    accessibilityLabel={name}
                    onPress={() => {
                      remember();
                      openVenue(slug);
                    }}
                    className="min-h-11 flex-row items-center gap-row py-stack-tight active:opacity-60"
                  >
                    <Icon icon={MapPin} size="body" tone="label" />
                    <Text variant="body" className="min-w-0 flex-1 font-semibold">{name}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {found.length > 0 ? (
              <Text variant="title">{`找到 ${found.length} 只`}</Text>
            ) : foundPlaces.length > 0 ? null : (
              <View className="gap-stack-tight">
                <Text variant="title">{`没有叫“${typed}”的熊猫`}</Text>
                <Text variant="body" className="text-muted-foreground">可以只打拼音首字母，比如 fb。</Text>
                <View className="items-start"><QuietLink icon={ScanFace} role="link" label="不知道它叫什么" onPress={openIdentify} /></View>
              </View>
            )}
          </>
        ) : (
          <>
            <RecentViews pandas={pandas} />
            <RecentSearches onPick={search} />
            <View className="items-start"><QuietLink icon={ScanFace} role="link" label="不知道它叫什么" onPress={openIdentify} /></View>
          </>
        )
      ) : (
        <>
          <View className="-my-stack-tight flex-row flex-wrap gap-x-stack">
            <QuietLink icon={ScanFace} role="link" label="不知道它叫什么" onPress={openIdentify} />
            <QuietLink icon={PawPrint} role="button" label="随便看一只" onPress={() => openPanda(pandas[Math.floor(Math.random() * pandas.length)]!.slug)} />
          </View>
          <Segmented value={view} options={VIEWS} onChange={setView} accessibilityLabel="怎么看" />
          {view === "homes" ? (
            <ClockStrip
              rows={homes.filter((row) => row.kind === "clock").sort((left, right) => left.offset - right.offset)}
              onPick={jumpTo}
            />
          ) : view === "years" ? (
            <YearStrip years={years.map(({ year }) => year)} onPick={jumpTo} />
          ) : (
            <View className="gap-row">
              <FilterStrip filter={filter} twins={twins.size > 0} onChange={setFilter} />
              <Text variant="title" className="tabular-nums">{`${faces.length} 只`}</Text>
            </View>
          )}
        </>
      )}
    </View>
  );

  return (
    <>
      {systemSearch}
      <StatusBarCover />
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(row) => row.key}
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: top, paddingBottom: bottom }}
        refreshControl={refreshControl}
        onScroll={({ nativeEvent }) => {
          scrolledTo.current = nativeEvent.contentOffset.y;
        }}
        onScrollBeginDrag={stopLanding}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          unmeasured.current = true;
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
        }}
        ListHeaderComponent={header}
        ListFooterComponent={
          searching ? undefined : (
            <View className="gap-section px-gutter pt-section" style={PAGE_COLUMN}>
              <Text variant="footnote" className="text-muted-foreground">{NOTES[view]}</Text>
              <LinkList links={LINKS} />
            </View>
          )
        }
        renderItem={({ item }) => {
          switch (item.kind) {
            case "clock":
              return <ClockRow row={item} />;
            case "home": {
              const venue = venueOf.get(item.home.slug);
              return <HomeRow row={item} onOpen={venue ? () => openVenue(venue) : undefined} />;
            }
            case "year":
              return <YearRow row={item} />;
            case "faces":
              return <WallRow pandas={item.pandas} columns={columns} />;
            case "result":
              return (
                <View className="px-gutter" style={PAGE_COLUMN}>
                  <PandaRow item={item.panda} last={item.last} highlight={typed} onOpen={remember} />
                </View>
              );
          }
        }}
      />
    </>
  );
}
