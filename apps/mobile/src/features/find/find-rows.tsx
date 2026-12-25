import { memo } from "react";
import { FlatList, Pressable, View, useWindowDimensions } from "react-native";

import { Chip } from "@/components/chip";
import { Chevron } from "@/components/grouped-list";
import { SideStrip } from "@/components/side-strip";
import { Text } from "@/components/ui/text";
import { ACTIVITY } from "@/features/my-panda/my-panda";
import { FACE_CELL, Face } from "@/features/pandas/face";
import type { PandaListItem } from "@/features/pandas/pandas";
import { PAGE_COLUMN, PAGE_MAX_WIDTH, GUTTER, pageColumn } from "@/lib/surface";
import { cn } from "@/lib/utils";

import type { FaceFilter, FindRow } from "./rows";

type Row<K extends FindRow["kind"]> = Extract<FindRow, { kind: K }>;

/** Black where it is dark. In the dark theme the page is black already, so the places with daylight are the lighter ones. */
const NIGHT = "bg-black";
const DAY = "bg-background dark:bg-card";

export function ClockRow({ row: { city, time, activity, dark } }: { row: Row<"clock"> }) {
  const ink = dark && "text-on-media";
  return (
    <View className={dark ? NIGHT : DAY}>
      <View className="gap-hair-gap px-gutter pt-section" style={PAGE_COLUMN}>
        <Text variant="display" role="heading" aria-level={2} className={cn("tabular-nums", ink)}>
          {`${city} ${time}`}
        </Text>
        <Text variant="body" className={cn(ink)}>
          {`大概在${ACTIVITY[activity]}`}
        </Text>
      </View>
    </View>
  );
}

/** A row of faces to look through sideways. Only those near the screen are drawn. */
function Faces({ pandas, label, onDark, birthdays }: { pandas: readonly PandaListItem[]; label: string; onDark?: boolean; birthdays?: ReadonlySet<string> }) {
  const { width } = useWindowDimensions();
  // The row starts at the column and runs on to the edge of the window.
  const edge = Math.max(GUTTER, (width - PAGE_MAX_WIDTH) / 2 + GUTTER);
  return (
    <FlatList
      horizontal
      data={pandas}
      keyExtractor={(panda) => panda.id}
      initialNumToRender={Math.ceil(width / FACE_CELL) + 1}
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      contentContainerClassName="gap-stack-tight"
      contentContainerStyle={{ paddingHorizontal: edge }}
      renderItem={({ item }) => (
        <Face
          id={item.id}
          slug={item.slug}
          name={item.name}
          note={birthdays?.has(item.id) ? "今天生日" : !birthdays && item.deceased ? "已离世" : null}
          ringed={birthdays?.has(item.id)}
          onDark={onDark}
        />
      )}
    />
  );
}

export function HomeRow({ row: { home, dark, birthdays }, onOpen }: { row: Row<"home">; onOpen?: () => void }) {
  const ink = dark ? "text-on-media" : undefined;
  const light = dark === null ? null : dark ? "天黑了" : "天亮着";
  const note = [`${home.pandas.length} 只`, light].filter(Boolean).join("，");
  return (
    <View className={cn("gap-row py-stack", dark ? NIGHT : DAY)}>
      <Pressable
        role={onOpen ? "link" : undefined}
        disabled={!onOpen}
        onPress={onOpen}
        accessibilityLabel={`${home.name}，${note}`}
        className="flex-row items-center justify-between gap-row px-gutter active:opacity-60"
        style={PAGE_COLUMN}
      >
        <View className="min-w-0 flex-1 gap-hair-gap">
          <Text variant="title" role="heading" className={ink}>
            {home.name}
          </Text>
          <Text variant="subheadline" className={cn("tabular-nums", dark ? "text-on-media" : "text-muted-foreground")}>
            {note}
          </Text>
        </View>
        {onOpen ? <Chevron /> : null}
      </Pressable>
      <Faces pandas={home.pandas} label={`住在${home.name}的熊猫`} onDark={dark === true} birthdays={birthdays} />
    </View>
  );
}

export function YearRow({ row: { year, pandas } }: { row: Row<"year"> }) {
  return (
    <View className="gap-row py-stack">
      <View className="flex-row items-baseline gap-row px-gutter" style={PAGE_COLUMN}>
        <Text variant="display" role="heading" aria-level={2} className="tabular-nums">
          {year}
        </Text>
        <Text variant="subheadline" className="text-muted-foreground tabular-nums">
          {`${pandas.length} 只`}
        </Text>
      </View>
      <Faces pandas={pandas} label={`${year} 年出生的熊猫`} />
    </View>
  );
}

/** How many faces fit side by side on the wall. */
export function useWallColumns(): number {
  const { width, fontScale } = useWindowDimensions();
  return Math.max(2, Math.floor(pageColumn(width) / (FACE_CELL * Math.min(fontScale, 1.6))));
}

export const WallRow = memo(function WallRow({ row, columns }: { row: Row<"faces">; columns: number }) {
  const { width } = useWindowDimensions();
  return (
    <View className="flex-row px-gutter pb-inset" style={PAGE_COLUMN}>
      {row.pandas.map((panda) => (
        <Face key={panda.id} id={panda.id} slug={panda.slug} name={panda.name} note={panda.deceased ? "已离世" : null} width={pageColumn(width) / columns} />
      ))}
    </View>
  );
});

/** What time it is everywhere pandas live, from west to east. Each leads to its place further down. */
export function ClockStrip({ rows, onPick }: { rows: readonly Row<"clock">[]; onPick: (key: string) => void }) {
  return (
    <SideStrip label="各地现在几点">
      {rows.map(({ key, city, time, dark, mixed }) => (
        <Pressable
          key={key}
          role="button"
          accessibilityLabel={`${city} ${time}，${mixed ? "有的地方天黑了" : dark ? "天黑了" : "天亮着"}`}
          onPress={() => onPick(key)}
          className={cn(
            "items-center rounded-tile border-hairline px-inset py-stack-tight active:opacity-60",
            dark ? "border-black bg-black dark:border-border" : "border-border bg-background dark:bg-card",
          )}
          style={{ borderCurve: "continuous" }}
        >
          <Text variant="footnote" className={cn(dark && "text-on-media")}>
            {city}
          </Text>
          <Text variant="stat" className={cn(dark && "text-on-media")}>
            {time}
          </Text>
        </Pressable>
      ))}
    </SideStrip>
  );
}

export function YearStrip({ years, onPick }: { years: readonly string[]; onPick: (year: string) => void }) {
  return (
    <SideStrip label="跳到哪一年">
      {years.map((year) => (
        <Chip key={year} label={year} appearance="ink" accessibilityLabel={`跳到 ${year} 年`} onPress={() => onPick(year)} />
      ))}
    </SideStrip>
  );
}

/** Choosing one again takes it away. */
export function FilterStrip({ filter, twins, onChange }: { filter: FaceFilter; twins: boolean; onChange: (filter: FaceFilter) => void }) {
  const choices: { label: string; chosen: boolean; next: Partial<FaceFilter> }[] = [
    { label: "在世", chosen: filter.life === "alive", next: { life: filter.life === "alive" ? null : "alive" } },
    { label: "已离世", chosen: filter.life === "deceased", next: { life: filter.life === "deceased" ? null : "deceased" } },
    { label: "雄性", chosen: filter.sex === "male", next: { sex: filter.sex === "male" ? null : "male" } },
    { label: "雌性", chosen: filter.sex === "female", next: { sex: filter.sex === "female" ? null : "female" } },
    ...(twins ? [{ label: "双胞胎", chosen: filter.twins, next: { twins: !filter.twins } }] : []),
  ];
  return (
    <SideStrip label="只看">
      {choices.map(({ label, chosen, next }) => (
        <Chip key={label} label={label} appearance="ink" selected={chosen} onPress={() => onChange({ ...filter, ...next })} />
      ))}
    </SideStrip>
  );
}
