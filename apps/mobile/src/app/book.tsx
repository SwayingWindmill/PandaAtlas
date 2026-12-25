import { useNavigation } from "expo-router";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { FlatList, Pressable, Share, View } from "react-native";

import { Icon } from "@/components/icon";
import { Share as ShareIcon } from "@/components/icons";
import { NO_WEB_BAR_TITLE, Page } from "@/components/page";
import { ScreenState } from "@/components/screen-state";
import { Segmented } from "@/components/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { track } from "@/features/analytics/analytics";
import { type Filter, type Group, entryDetail, filterEntries, wallNote } from "@/features/book/book";
import { type Book, useBook } from "@/features/book/use-book";
import { localToday } from "@/features/engagement/seen";
import { WallRow, useWallColumns } from "@/features/find/find-rows";
import { faceRows } from "@/features/find/rows";
import { FaceStrip } from "@/features/pandas/face-strip";
import { type PandaListItem } from "@/features/pandas/pandas";
import { longDate } from "@/features/pandas/profile";
import { useBottomClearance } from "@/lib/bottom-clearance";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { PAGE_COLUMN } from "@/lib/surface";

const TITLE = "认识的熊猫";

const VIEWS = [
  { value: "all", label: "全部" },
  { value: "seen", label: "见过" },
  { value: "recognized", label: "认出" },
  { value: "places", label: "按地方" },
] as const satisfies readonly { value: Filter | "places"; label: string }[];

const EMPTY: Record<(typeof VIEWS)[number]["value"], string> = {
  all: "还没有认识的熊猫。认对一张脸，或者在见过的熊猫页面上记下来，它就会到这里来。",
  seen: "亲眼见过哪只，就在它的页面上点“见过”。",
  recognized: "认对一张脸，那只熊猫就会到这里来。",
  places: "认识一只熊猫后，这里会告诉你它住的地方还有谁。",
};

type Row = { key: string; pandas: PandaListItem[]; base?: undefined } | { key: string; base: Group; pandas: PandaListItem[] };

/** Everyone who lives at a place, those the fan knows first and the others pale. */
function BaseRow({ base, pandas, known }: { base: Group; pandas: PandaListItem[]; known: ReadonlySet<string> }) {
  const all = base.members.length > 0 && base.known === base.members.length;
  const lines = [
    base.members.length === 0 ? "现在没有熊猫住在这里。" : all ? `${base.members.length} 只你全认识。` : `${base.members.length} 只里你认识 ${base.known} 只。`,
    base.visitedOn ? `上次去是 ${longDate(base.visitedOn)}。` : null,
  ];
  return (
    <View className="gap-row py-stack">
      <View className="gap-hair-gap px-gutter" style={PAGE_COLUMN}>
        <Text variant="title">{base.title}</Text>
        <Text variant="subheadline" className="text-muted-foreground tabular-nums">{lines.filter(Boolean).join("")}</Text>
      </View>
      {pandas.length > 0 ? (
        <FaceStrip
          pandas={pandas}
          label={`住在${base.title}的熊猫`}
          look={({ id, name }) => (known.has(id) ? {} : { faint: true, spoken: `${name}，还不认识` })}
        />
      ) : null}
    </View>
  );
}

function Loaded({ book }: { book: Book }) {
  const navigation = useNavigation();
  const bottom = useBottomClearance();
  const refreshControl = usePullToRefresh();
  const columns = useWallColumns();
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("all");
  const { entries, seenCount } = book.list;
  const places = new Set(book.visits.map((visit) => visit.placeId)).size;
  const byId = useMemo(() => new Map(entries.map((entry) => [entry.pandaId, entry])), [entries]);
  const known = useMemo(() => new Set(byId.keys()), [byId]);

  const rows = useMemo((): Row[] => {
    const named = (ids: readonly string[]) => ids.flatMap((id) => book.pandas.get(id) ?? []);
    if (view !== "places") return faceRows(named(filterEntries(entries, view).map((entry) => entry.pandaId)), columns);
    return book.bases
      .filter((base) => base.known > 0 || base.visitedOn !== null)
      .map((base) => ({
        key: base.key,
        base,
        pandas: named([...base.members].sort((left, right) => Number(known.has(right)) - Number(known.has(left)))),
      }));
  }, [book, columns, entries, known, view]);

  const look = useCallback(
    ({ id, name }: PandaListItem) => {
      const entry = byId.get(id);
      if (!entry) return {};
      const detail = entryDetail(entry, (placeId) => book.placeNames.get(placeId) ?? null);
      return { note: wallNote(entry, view === "places" ? "all" : view, localToday().slice(0, 4)), spoken: `${name}，${detail}` };
    },
    [book, byId, view],
  );

  useLayoutEffect(() => {
    // The page draws its own title; an empty bar title on the web would be a second heading.
    navigation.setOptions({ title: "", ...NO_WEB_BAR_TITLE });
  }, [navigation]);

  useLayoutEffect(() => {
    if (entries.length === 0) return;
    const facts = [`我认识 ${entries.length} 只大熊猫`, seenCount > 0 ? `亲眼见过 ${seenCount} 只` : null, places > 0 ? `去过 ${places} 个看熊猫的地方` : null];
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          role="button"
          accessibilityLabel="分享认识的熊猫"
          onPress={() => {
            track("share", { kind: "book" });
            void Share.share({ message: `${facts.filter(Boolean).join("，")}。来自吱熊猫` }).catch(() => undefined);
          }}
          className="size-11 items-center justify-center active:opacity-60"
        >
          <Icon icon={ShareIcon} size="body" tone="label" strokeWidth={2} />
        </Pressable>
      ),
    });
    return () => navigation.setOptions({ headerRight: undefined });
  }, [navigation, entries.length, seenCount, places]);

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: bottom }}
      refreshControl={refreshControl}
      ListHeaderComponent={
        <View className="gap-stack px-gutter pb-inset" style={PAGE_COLUMN}>
          <Text variant="display" role="heading" aria-level={1}>{TITLE}</Text>
          <Segmented value={view} options={VIEWS} onChange={setView} accessibilityLabel="看哪些熊猫" />
          {rows.length === 0 ? (
            <Text variant="body" className="text-muted-foreground">{EMPTY[view]}</Text>
          ) : view === "places" ? null : (
            <Text variant="title" className="tabular-nums">{`${filterEntries(entries, view).length} 只`}</Text>
          )}
        </View>
      }
      renderItem={({ item }) =>
        item.base ? <BaseRow base={item.base} pandas={item.pandas} known={known} /> : <WallRow pandas={item.pandas} columns={columns} look={look} />
      }
    />
  );
}

export default function BookScreen() {
  const { book, problem, retry } = useBook();
  if (book) return <Loaded book={book} />;
  return (
    <Page title={TITLE} prominent>
      {problem ? <ScreenState message={problem} actionLabel={retry ? "重试" : undefined} onAction={retry ?? undefined} /> : <Skeleton className="h-40 w-full rounded-group" accessibilityLabel="正在加载" />}
    </Page>
  );
}
